// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";

dns.setDefaultResultOrder("ipv4first");
import { createClient, type SupabaseClient, type Session } from "@supabase/supabase-js";
import { NextRequest } from "next/server";

function loadDotEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadDotEnvLocal();

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ""
).trim();
const SUPABASE_SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

const hasRealDbCreds =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  Boolean(SUPABASE_SERVICE_KEY) &&
  !SUPABASE_URL.includes("placeholder") &&
  !SUPABASE_ANON_KEY.includes("placeholder");

let activeClient: SupabaseClient | null = null;
let activeCollegeId: string | undefined;

vi.mock("@/lib/supabase/server", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase/server")>(
    "@/lib/supabase/server"
  );
  return {
    ...actual,
    createServerSupabaseClient: async () => {
      if (!activeClient) throw new Error("No active test Supabase client.");
      return activeClient as any;
    },
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "tcm_college" && activeCollegeId ? { value: activeCollegeId } : undefined,
    getAll: () => [],
  }),
}));

import { POST as createStudentPost } from "@/app/api/owner/students/route";
import {
  GET as getEnrolments,
  POST as postEnrolments,
} from "@/app/api/owner/classes/[id]/enrolments/route";
import { GET as getFees, POST as generateFees } from "@/app/api/owner/fees/route";
import { POST as collectSplitPost } from "@/app/api/owner/fees/collect-split/route";
import { POST as batchMarkPaidPost } from "@/app/api/owner/fees/batch-mark-paid/route";
import { GET as getReceipt } from "@/app/api/owner/fees/receipt/[receiptNo]/route";
import { GET as getTeacherToday } from "@/app/api/teacher/today/route";
import { POST as markSessionPost } from "@/app/api/teacher/sessions/[id]/mark/route";
import { POST as makeupSessionPost } from "@/app/api/teacher/sessions/makeup/route";
import { POST as correctionReqPost } from "@/app/api/teacher/sessions/[id]/correction-request/route";
import { POST as resolveReqPost } from "@/app/api/owner/requests/[id]/resolve/route";
import {
  GET as getOwnerSalaries,
  POST as recalcSalariesPost,
} from "@/app/api/owner/salaries/route";
import { POST as paySalaryPost } from "@/app/api/owner/salaries/pay/route";
import { GET as getTeacherSalaries } from "@/app/api/teacher/salaries/route";

function makeReq(url: string, method = "GET", body?: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Core Business Flows E2E (Enrol -> Fee -> Mark -> Salary)", () => {
  if (!hasRealDbCreds) {
    it("requires real Supabase credentials on main branch CI", () => {
      if (process.env.CI_REQUIRE_REAL_DB === "true") {
        throw new Error(
          "Core-flows E2E tests cannot be skipped on main: missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY."
        );
      }
      expect(true).toBe(true);
    });
    return;
  }

  const RUN_ID = `ze2e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let admin: SupabaseClient;
  let ownerClient: SupabaseClient;
  let teacherClient: SupabaseClient;

  let collegeId = "";
  let yearId = "";
  let gradeId = "";
  let subjectId = "";
  let teacherId = "";
  let classId = "";
  let ownerUserId = "";
  let teacherUserId = "";
  const createdUserIds: string[] = [];

  async function signIn(email: string, password: string): Promise<{ client: SupabaseClient; session: Session }> {
    const c = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await c.auth.signInWithPassword({ email, password });
    if (error || !data.session) throw new Error(`Sign-in failed for ${email}: ${error?.message}`);
    const authed = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${data.session.access_token}` } },
    });
    return { client: authed, session: data.session };
  }

  beforeAll(async () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_KEY) {
      throw new Error("Missing Supabase env vars for E2E test.");
    }
    admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const ownerEmail = `${RUN_ID}_owner@example.com`;
    const teacherEmail = `${RUN_ID}_teacher@example.com`;
    const pw = "TestPass#2026!";

    async function createUserWithRetry(email: string, fullName: string) {
      let lastErr: string | undefined;
      for (let i = 0; i < 5; i++) {
        try {
          const { data, error } = await admin.auth.admin.createUser({
            email,
            password: pw,
            email_confirm: true,
            user_metadata: { full_name: fullName },
          });
          if (!error && data.user) return data.user;
          lastErr = error?.message;
        } catch (err: any) {
          lastErr = err?.message || String(err);
        }
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
      throw new Error(`Create user failed (${email}): ${lastErr}`);
    }

    const u1User = await createUserWithRetry(ownerEmail, "E2E Owner");
    ownerUserId = u1User.id;
    createdUserIds.push(ownerUserId);

    const u2User = await createUserWithRetry(teacherEmail, "E2E Teacher");
    teacherUserId = u2User.id;
    createdUserIds.push(teacherUserId);

    const { data: col, error: ce } = await admin
      .from("colleges")
      .insert({
        name: `E2E College ${RUN_ID}`,
        slug: RUN_ID,
        timezone: "Asia/Colombo",
        status: "active",
      })
      .select("id")
      .single();
    if (ce || !col) throw new Error(`Create college failed: ${ce?.message}`);
    collegeId = col.id;

    const { data: starterPlan } = await admin
      .from("plans")
      .select("id")
      .eq("name", "Starter")
      .limit(1)
      .single();
    if (starterPlan) {
      let subErr: { message: string } | null = null;
      for (let i = 0; i < 3; i++) {
        const res = await admin.from("subscriptions").upsert(
          {
            college_id: collegeId,
            plan_id: starterPlan.id,
            billing_cycle: "monthly",
            price: 1000,
            status: "active",
            anchor_date: "2026-01-01",
            paid_through: "2099-12-31",
          },
          { onConflict: "college_id" }
        );
        subErr = res.error;
        if (!subErr) break;
      }
      if (subErr) throw new Error(`Create subscription failed: ${subErr.message}`);
    } else {
      throw new Error("Starter plan not found.");
    }

    async function retryOp(
      label: string,
      fn: () => Promise<{ data: { id: string } | null; error: { message: string } | null }>
    ): Promise<{ id: string }> {
      let lastErr: string | undefined;
      for (let i = 0; i < 3; i++) {
        const { data, error } = await fn();
        if (!error && data) return data;
        lastErr = error?.message || "No data returned";
      }
      throw new Error(`${label} failed: ${lastErr}`);
    }

    const yr = await retryOp("academic_years", async () =>
      await admin
        .from("academic_years")
        .insert({ college_id: collegeId, label: "2026", is_active: true })
        .select("id")
        .single()
    );
    yearId = yr.id;

    const gr = await retryOp("grades", async () =>
      await admin
        .from("grades")
        .insert({ college_id: collegeId, name: "Grade 10", number: 10 })
        .select("id")
        .single()
    );
    gradeId = gr.id;

    const sub = await retryOp("subjects", async () =>
      await admin
        .from("subjects")
        .insert({ college_id: collegeId, name: "Mathematics" })
        .select("id")
        .single()
    );
    subjectId = sub.id;

    const tch = await retryOp("teachers", async () =>
      await admin
        .from("teachers")
        .insert({
          college_id: collegeId,
          user_id: teacherUserId,
          full_name: "Ms. E2E Teacher",
          email: teacherEmail,
          active: true,
        })
        .select("id")
        .single()
    );
    teacherId = tch.id;

    const { error: memErr } = await admin.from("memberships").insert([
      { college_id: collegeId, user_id: ownerUserId, role: "owner", active: true },
      { college_id: collegeId, user_id: teacherUserId, role: "teacher", active: true },
    ]);
    if (memErr) throw new Error(`Create memberships failed: ${memErr.message}`);

    const cls = await retryOp("classes", async () =>
      await admin
        .from("classes")
        .insert({
          college_id: collegeId,
          year_id: yearId,
          grade_id: gradeId,
          subject_id: subjectId,
          teacher_id: teacherId,
          name: "Grade 10 Mathematics",
        })
        .select("id")
        .single()
    );
    classId = cls.id;

    await admin.from("class_terms").insert({
      college_id: collegeId,
      class_id: classId,
      effective_from: "2026-01-01",
      monthly_fee: 2500,
      teacher_share: 1500,
      required_sessions: 2,
    });

    ownerClient = (await signIn(ownerEmail, pw)).client;
    teacherClient = (await signIn(teacherEmail, pw)).client;
  }, 120000);

  afterAll(async () => {
    if (collegeId) {
      await admin.from("invoice_lines").delete().eq("college_id", collegeId);
      await admin.from("invoices").delete().eq("college_id", collegeId);
      await admin.from("salary_records").delete().eq("college_id", collegeId);
      await admin.from("fee_records").delete().eq("college_id", collegeId);
      await admin.from("correction_requests").delete().eq("college_id", collegeId);
      await admin.from("sessions").delete().eq("college_id", collegeId);
      await admin.from("slots").delete().eq("college_id", collegeId);
      await admin.from("enrolments").delete().eq("college_id", collegeId);
      await admin.from("class_terms").delete().eq("college_id", collegeId);
      await admin.from("classes").delete().eq("college_id", collegeId);
      await admin.from("teachers").delete().eq("college_id", collegeId);
      await admin.from("students").delete().eq("college_id", collegeId);
      await admin.from("grades").delete().eq("college_id", collegeId);
      await admin.from("subjects").delete().eq("college_id", collegeId);
      await admin.from("academic_years").delete().eq("college_id", collegeId);
      await admin.from("counters").delete().eq("college_id", collegeId);
      await admin.from("colleges").delete().eq("id", collegeId);
    }
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }, 120000);

  it("executes student enrol -> fee collection -> teacher mark & makeup -> salary calc & pay", async () => {
    const monthKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "2-digit",
    })
      .format(new Date())
      .slice(0, 7);
    const monthDate = `${monthKey}-01`;
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    // 1. STUDENT CREATION & ENROLMENT
    activeClient = ownerClient;
    activeCollegeId = collegeId;

    const s1Res = await createStudentPost(
      makeReq("http://localhost/api/owner/students", "POST", {
        name: "Student One",
        grade: "Grade 10",
        yearId: "2026",
        school: "Royal College",
        address: "10 College Ave, Colombo",
        guardianName: "Parent One",
        guardianPhone: "0771111111",
        admissionFee: { amount: 1000, status: "unpaid" },
        enrolledClassIds: [classId],
      })
    );
    const s1Body = await s1Res.json();
    expect(s1Res.status, JSON.stringify(s1Body)).toBe(201);
    const student1Id = s1Body.student.id;
    expect(student1Id).toBeTruthy();

    const s2Res = await createStudentPost(
      makeReq("http://localhost/api/owner/students", "POST", {
        name: "Student Two",
        grade: "Grade 10",
        yearId: "2026",
        school: "Visakha Vidyalaya",
        address: "20 College Ave, Colombo",
        guardianName: "Parent Two",
        guardianPhone: "0772222222",
        admissionFee: { amount: 1000, status: "paid", method: "cash", paidDate: todayStr },
        enrolledClassIds: [],
      })
    );
    const s2Body = await s2Res.json();
    expect(s2Res.status, JSON.stringify(s2Body)).toBe(201);
    const student2Id = s2Body.student.id;

    const enrollRes = await postEnrolments(
      makeReq(`http://localhost/api/owner/classes/${classId}/enrolments`, "POST", {
        studentIds: [student2Id],
        joinedMonth: monthKey,
      }),
      { params: Promise.resolve({ id: classId }) }
    );
    expect(enrollRes.status).toBe(200);
    expect((await enrollRes.json()).enrolledCount).toBe(1);

    const listEnrolRes = await getEnrolments(
      makeReq(`http://localhost/api/owner/classes/${classId}/enrolments`),
      { params: Promise.resolve({ id: classId }) }
    );
    expect(listEnrolRes.status).toBe(200);
    expect((await listEnrolRes.json()).enrolments).toHaveLength(2);

    // 2. FEE GENERATION & COLLECTION
    const genFeesRes = await generateFees(
      makeReq("http://localhost/api/owner/fees", "POST", { month: monthKey })
    );
    expect(genFeesRes.status).toBe(200);

    const feesRes = await getFees(
      makeReq(`http://localhost/api/owner/fees?month=${monthKey}`)
    );
    expect(feesRes.status).toBe(200);
    const feesData = await feesRes.json();
    expect(feesData.fees).toHaveLength(2);
    expect(feesData.summary.totalExpected).toBe(5000);
    expect(feesData.summary.unpaidCount).toBe(2);

    const s1Fee = feesData.fees.find((f: any) => f.studentId === student1Id);
    const s2Fee = feesData.fees.find((f: any) => f.studentId === student2Id);

    // Collect split (monthly fee + admission fee) for Student 1
    const splitRes = await collectSplitPost(
      makeReq("http://localhost/api/owner/fees/collect-split", "POST", {
        studentId: student1Id,
        feeIds: [s1Fee.id],
        includeAdmission: true,
        admissionAmount: 1000,
        paymentMethod: "cash",
      })
    );
    expect(splitRes.status).toBe(200);
    const splitBody = await splitRes.json();
    expect(splitBody.feeReceiptNo).toBeTruthy();
    expect(splitBody.admissionReceiptNo).toBeTruthy();

    // Batch mark paid for Student 2
    const batchRes = await batchMarkPaidPost(
      makeReq("http://localhost/api/owner/fees/batch-mark-paid", "POST", {
        feeIds: [s2Fee.id],
        paymentMethod: "bank",
      })
    );
    expect(batchRes.status).toBe(200);

    const feesAfter = await (
      await getFees(makeReq(`http://localhost/api/owner/fees?month=${monthKey}`))
    ).json();
    expect(feesAfter.summary.totalCollected).toBe(5000);
    expect(feesAfter.summary.paidCount).toBe(2);
    expect(feesAfter.summary.unpaidCount).toBe(0);

    const receiptRes = await getReceipt(
      makeReq(`http://localhost/api/owner/fees/receipt/${splitBody.feeReceiptNo}`),
      { params: Promise.resolve({ receiptNo: splitBody.feeReceiptNo }) }
    );
    expect(receiptRes.status).toBe(200);

    // 3. TEACHER CLASS MARKING, MAKEUP & CORRECTION REQUEST
    // Insert 2 sessions for today (one already started 00:01-01:01 so marking window is open)
    const { data: sessRows, error: se } = await admin
      .from("sessions")
      .insert([
        {
          college_id: collegeId,
          class_id: classId,
          teacher_id: teacherId,
          session_date: todayStr,
          start_time: "00:01",
          end_time: "01:01",
          type: "regular",
          status: "scheduled",
          counts_for_month: monthDate,
        },
        {
          college_id: collegeId,
          class_id: classId,
          teacher_id: teacherId,
          session_date: todayStr,
          start_time: "01:15",
          end_time: "02:15",
          type: "regular",
          status: "scheduled",
          counts_for_month: monthDate,
        },
      ])
      .select("id");
    if (se || !sessRows || sessRows.length < 2) {
      throw new Error(`Insert test sessions failed: ${se?.message}`);
    }

    activeClient = teacherClient;
    const todayRes = await getTeacherToday();
    expect(todayRes.status).toBe(200);
    const todayBody = await todayRes.json();
    expect(todayBody.teacherName).toBe("Ms. E2E Teacher");
    expect(todayBody.todaySessions).toHaveLength(2);

    const mark1 = await markSessionPost(
      makeReq(`http://localhost/api/teacher/sessions/${sessRows[0].id}/mark`, "POST", {
        status: "held",
      }),
      { params: Promise.resolve({ id: sessRows[0].id }) }
    );
    expect(mark1.status).toBe(200);

    const mark2 = await markSessionPost(
      makeReq(`http://localhost/api/teacher/sessions/${sessRows[1].id}/mark`, "POST", {
        status: "missed",
      }),
      { params: Promise.resolve({ id: sessRows[1].id }) }
    );
    expect(mark2.status).toBe(200);

    // Teacher schedules a make-up session on a different time
    const makeupRes = await makeupSessionPost(
      makeReq("http://localhost/api/teacher/sessions/makeup", "POST", {
        classId,
        date: todayStr,
        startTime: "02:30",
        endTime: "03:30",
        countsForMonth: monthKey,
      })
    );
    expect(makeupRes.status).toBe(201);
    const makeupSessionId = (await makeupRes.json()).sessionId;

    // Mark makeup session as held
    const markMakeup = await markSessionPost(
      makeReq(`http://localhost/api/teacher/sessions/${makeupSessionId}/mark`, "POST", {
        status: "held",
      }),
      { params: Promise.resolve({ id: makeupSessionId }) }
    );
    expect(markMakeup.status).toBe(200);

    // Teacher submits correction request on sessRows[1] (missed -> held) and Owner approves
    const corrRes = await correctionReqPost(
      makeReq(
        `http://localhost/api/teacher/sessions/${sessRows[1].id}/correction-request`,
        "POST",
        { requestedStatus: "held", reason: "Session was actually conducted" }
      ),
      { params: Promise.resolve({ id: sessRows[1].id }) }
    );
    const corrBody = await corrRes.json();
    expect(corrRes.status, JSON.stringify(corrBody)).toBe(201);
    const reqId = corrBody.request.id;

    activeClient = ownerClient;
    const resolveRes = await resolveReqPost(
      makeReq(`http://localhost/api/owner/requests/${reqId}/resolve`, "POST", {
        decision: "approved",
      }),
      { params: Promise.resolve({ id: reqId }) }
    );
    expect(resolveRes.status).toBe(200);

    // 4. TEACHER SALARY CALCULATION & PAYMENT
    const recalcRes = await recalcSalariesPost(
      makeReq("http://localhost/api/owner/salaries", "POST", { month: monthKey })
    );
    expect(recalcRes.status).toBe(200);

    const ownerSalRes = await getOwnerSalaries(
      makeReq(`http://localhost/api/owner/salaries?month=${monthKey}`)
    );
    expect(ownerSalRes.status).toBe(200);
    const ownerSalBody = await ownerSalRes.json();
    expect(ownerSalBody.records).toHaveLength(1);
    const salRec = ownerSalBody.records[0];
    expect(salRec.studentCount).toBe(2);
    expect(salRec.heldSessions).toBe(3); // 2 regular held (after correction) + 1 makeup held
    expect(salRec.requiredSessions).toBe(2);
    expect(salRec.status).toBe("ready");
    expect(salRec.amount).toBe(3000); // 2 students * 1500 teacher share

    const payRes = await paySalaryPost(
      makeReq("http://localhost/api/owner/salaries/pay", "POST", {
        teacherId,
        month: monthKey,
        classIds: [classId],
        depositDate: todayStr,
        paymentMethod: "bank",
      })
    );
    expect(payRes.status).toBe(200);
    const payBody = await payRes.json();
    expect(payBody.invoiceNo).toBeTruthy();

    // Teacher sees paid salary & invoice
    activeClient = teacherClient;
    const tchSalRes = await getTeacherSalaries(
      makeReq(`http://localhost/api/teacher/salaries?month=${monthKey}`)
    );
    expect(tchSalRes.status).toBe(200);
    const tchSalBody = await tchSalRes.json();
    expect(tchSalBody.salaries).toHaveLength(1);
    expect(tchSalBody.salaries[0].isPaid).toBe(true);
    expect(tchSalBody.salaries[0].invoiceNo).toBe(payBody.invoiceNo);
    expect(tchSalBody.invoices).toHaveLength(1);
    expect(tchSalBody.invoices[0].total).toBe(3000);
  }, 120000);
});
