import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient, type Session } from "@supabase/supabase-js";
import { NextRequest } from "next/server";

// Load .env.local automatically when running locally without injected env vars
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
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnvLocal();

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  ""
).trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

const hasRealDbCreds =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  Boolean(SUPABASE_SERVICE_ROLE_KEY) &&
  !SUPABASE_URL.includes("placeholder") &&
  !SUPABASE_ANON_KEY.includes("placeholder");

// Cookie state swapped per API route assertion
let mockCookieList: Array<{ name: string; value: string }> = [];

vi.mock("next/headers.js", () => ({
  cookies: async () => ({
    getAll: () => mockCookieList,
    get: (name: string) => mockCookieList.find((c) => c.name === name),
    set: (name: string, value: string) => {
      const idx = mockCookieList.findIndex((c) => c.name === name);
      if (idx >= 0) mockCookieList[idx] = { name, value };
      else mockCookieList.push({ name, value });
    },
  }),
  headers: async () => new Headers(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => mockCookieList,
    get: (name: string) => mockCookieList.find((c) => c.name === name),
    set: (name: string, value: string) => {
      const idx = mockCookieList.findIndex((c) => c.name === name);
      if (idx >= 0) mockCookieList[idx] = { name, value };
      else mockCookieList.push({ name, value });
    },
  }),
  headers: async () => new Headers(),
}));

function setSessionCookies(session: Session, collegeId?: string) {
  const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
  const cookieName = `sb-${projectRef}-auth-token`;
  const encoded = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  mockCookieList = [{ name: cookieName, value: encoded }];
  if (collegeId) {
    mockCookieList.push({ name: "tcm_college", value: collegeId });
  }
}

describe("Item 3: Real-DB Multi-Tenant & Role Isolation", () => {
  if (!hasRealDbCreds) {
    it("requires real Supabase credentials on main branch CI", () => {
      if (process.env.CI_REQUIRE_REAL_DB === "true") {
        throw new Error(
          "Real-DB isolation tests cannot be skipped on main: missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY."
        );
      }
      expect(true).toBe(true);
    });
    return;
  }

  const runId = `ziso_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const password = `ZIso!${Math.random().toString(36).slice(2, 8)}99`;

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const createdCollegeIds: string[] = [];
  const createdUserIds: string[] = [];

  interface UserFixture {
    id: string;
    email: string;
    session: Session;
    client: SupabaseClient;
  }

  let collegeAId = "";
  let collegeBId = "";
  let collegeLId = "";

  let ownerA!: UserFixture;
  let ownerB!: UserFixture;
  let ownerL!: UserFixture;
  let teacherA!: UserFixture;
  let teacherB!: UserFixture;
  let dualTeacher!: UserFixture;
  let superAdmin!: UserFixture;

  let teacherARecordId = "";
  let teacherBRecordId = "";
  let classAId = "";
  let classBId = "";
  let studentAId = "";
  let studentBId = "";
  let feeAId = "";
  let feeBId = "";

  async function createSignedInUser(label: string): Promise<UserFixture> {
    const email = `${runId}_${label}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `Test ${label}` },
    });
    if (error || !data.user) {
      throw new Error(`Failed to create test user ${label}: ${error?.message}`);
    }
    createdUserIds.push(data.user.id);

    await admin.from("profiles").upsert({
      user_id: data.user.id,
      full_name: `Test ${label}`,
    });

    const anonAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: signInData, error: signInErr } = await anonAuth.auth.signInWithPassword({
      email,
      password,
    });
    if (signInErr || !signInData.session) {
      throw new Error(`Failed to sign in test user ${label}: ${signInErr?.message}`);
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        headers: {
          Authorization: `Bearer ${signInData.session.access_token}`,
        },
      },
    });

    return {
      id: data.user.id,
      email,
      session: signInData.session,
      client: userClient,
    };
  }

  async function seedCollegeData(opts: {
    slugSuffix: string;
    ownerId: string;
    teacherUserId: string;
    dualUserId?: string;
    locked?: boolean;
  }) {
    const { data: col, error: colErr } = await admin
      .from("colleges")
      .insert({
        name: `Isolation College ${opts.slugSuffix} ${runId}`,
        slug: `${runId}-${opts.slugSuffix}`.toLowerCase(),
        status: "active",
      })
      .select("id")
      .single();
    if (colErr || !col) throw new Error(`College insert failed: ${colErr?.message}`);
    createdCollegeIds.push(col.id);

    const { data: starterPlan } = await admin
      .from("plans")
      .select("id")
      .ilike("name", "Starter")
      .limit(1)
      .maybeSingle();

    if (starterPlan) {
      const trialEnd = opts.locked ? "2020-01-01" : "2027-12-31";
      const { error: subErr } = await admin.from("subscriptions").upsert(
        {
          college_id: col.id,
          plan_id: starterPlan.id,
          billing_cycle: "monthly",
          price: 1000,
          status: "trial",
          trial_ends_on: trialEnd,
          paid_through: opts.locked ? "2020-01-01" : null,
        },
        { onConflict: "college_id" }
      );
      if (subErr) throw new Error(`Subscription upsert failed: ${subErr.message}`);
    }

    await admin.from("memberships").insert({
      college_id: col.id,
      user_id: opts.ownerId,
      role: "owner",
      active: true,
    });

    await admin.from("memberships").insert({
      college_id: col.id,
      user_id: opts.teacherUserId,
      role: "teacher",
      active: true,
    });

    if (opts.dualUserId) {
      await admin.from("memberships").insert({
        college_id: col.id,
        user_id: opts.dualUserId,
        role: "teacher",
        active: true,
      });
    }

    const { data: yr, error: yrErr } = await admin
      .from("academic_years")
      .insert({
        college_id: col.id,
        label: "2026",
        is_active: true,
        finished: false,
      })
      .select("id")
      .single();
    if (yrErr || !yr) throw new Error(`Year insert failed: ${yrErr?.message}`);

    const { data: gr, error: grErr } = await admin
      .from("grades")
      .insert({
        college_id: col.id,
        number: 10,
        name: "Grade 10",
      })
      .select("id")
      .single();
    if (grErr || !gr) throw new Error(`Grade insert failed: ${grErr?.message}`);

    const { data: sub, error: subErr } = await admin
      .from("subjects")
      .insert({
        college_id: col.id,
        name: "Mathematics",
      })
      .select("id")
      .single();
    if (subErr || !sub) throw new Error(`Subject insert failed: ${subErr?.message}`);

    const { data: teacherRow, error: tErr } = await admin
      .from("teachers")
      .insert({
        college_id: col.id,
        user_id: opts.teacherUserId,
        full_name: `Teacher ${opts.slugSuffix}`,
        email: `${runId}_t_${opts.slugSuffix}@example.com`,
        active: true,
      })
      .select("id")
      .single();
    if (tErr || !teacherRow) throw new Error(`Teacher insert failed: ${tErr?.message}`);

    if (opts.dualUserId) {
      await admin.from("teachers").insert({
        college_id: col.id,
        user_id: opts.dualUserId,
        full_name: `Dual Teacher ${opts.slugSuffix}`,
        email: `${runId}_dual_${opts.slugSuffix}@example.com`,
        active: true,
      });
    }

    const { data: cls, error: clsErr } = await admin
      .from("classes")
      .insert({
        college_id: col.id,
        year_id: yr.id,
        grade_id: gr.id,
        subject_id: sub.id,
        teacher_id: teacherRow.id,
        name: `Grade 10 Mathematics (${opts.slugSuffix})`,
      })
      .select("id")
      .single();
    if (clsErr || !cls) throw new Error(`Class insert failed: ${clsErr?.message}`);

    const { data: student, error: stErr } = await admin
      .from("students")
      .insert({
        college_id: col.id,
        full_name: `Student ${opts.slugSuffix}`,
        guardian_name: `Guardian ${opts.slugSuffix}`,
        guardian_phone: "0770000001",
        admission_status: "unpaid",
      })
      .select("id")
      .single();
    if (stErr || !student) throw new Error(`Student insert failed: ${stErr?.message}`);

    await admin.from("student_years").insert({
      college_id: col.id,
      student_id: student.id,
      year_id: yr.id,
      grade_id: gr.id,
      status: "active",
    });

    await admin.from("enrolments").insert({
      college_id: col.id,
      class_id: cls.id,
      student_id: student.id,
      joined_month: "2026-12-01",
    });

    await admin.from("slots").insert({
      college_id: col.id,
      class_id: cls.id,
      weekday: 1,
      start_time: "09:00",
      end_time: "11:00",
      valid_from: "2026-01-01",
      valid_to: "2026-12-31",
    });

    const { data: feeRow, error: feeErr } = await admin
      .from("fee_records")
      .insert({
        college_id: col.id,
        student_id: student.id,
        class_id: cls.id,
        month: "2026-12-01",
        amount: 2500,
        teacher_share: 2000,
        status: "unpaid",
      })
      .select("id")
      .single();
    if (feeErr || !feeRow) throw new Error(`Fee insert failed: ${feeErr?.message}`);

    const { error: salErr } = await admin.from("salary_records").insert({
      college_id: col.id,
      teacher_id: teacherRow.id,
      class_id: cls.id,
      month: "2026-12-01",
      amount: 2000,
      status: "ready",
    });
    if (salErr) throw new Error(`Salary insert failed: ${salErr.message}`);

    return {
      collegeId: col.id,
      teacherId: teacherRow.id,
      classId: cls.id,
      studentId: student.id,
      feeId: feeRow.id,
    };
  }

  beforeAll(async () => {
    ownerA = await createSignedInUser("ownerA");
    ownerB = await createSignedInUser("ownerB");
    ownerL = await createSignedInUser("ownerL");
    teacherA = await createSignedInUser("teacherA");
    teacherB = await createSignedInUser("teacherB");
    dualTeacher = await createSignedInUser("dualTeacher");
    superAdmin = await createSignedInUser("superAdmin");

    await admin.from("platform_admins").upsert({ user_id: superAdmin.id });

    const dataA = await seedCollegeData({
      slugSuffix: "a",
      ownerId: ownerA.id,
      teacherUserId: teacherA.id,
      dualUserId: dualTeacher.id,
    });
    collegeAId = dataA.collegeId;
    teacherARecordId = dataA.teacherId;
    classAId = dataA.classId;
    studentAId = dataA.studentId;
    feeAId = dataA.feeId;

    const dataB = await seedCollegeData({
      slugSuffix: "b",
      ownerId: ownerB.id,
      teacherUserId: teacherB.id,
      dualUserId: dualTeacher.id,
    });
    collegeBId = dataB.collegeId;
    teacherBRecordId = dataB.teacherId;
    classBId = dataB.classId;
    studentBId = dataB.studentId;
    feeBId = dataB.feeId;

    const dataL = await seedCollegeData({
      slugSuffix: "locked",
      ownerId: ownerL.id,
      teacherUserId: teacherA.id,
      locked: true,
    });
    collegeLId = dataL.collegeId;
  }, 60000);

  afterAll(async () => {
    for (const cid of createdCollegeIds) {
      await admin.from("sessions").delete().eq("college_id", cid);
      await admin.from("slots").delete().eq("college_id", cid);
      await admin.from("enrolments").delete().eq("college_id", cid);
      await admin.from("classes").delete().eq("college_id", cid);
      await admin.from("teachers").delete().eq("college_id", cid);
      await admin.from("students").delete().eq("college_id", cid);
      await admin.from("colleges").delete().eq("id", cid);
    }
    for (const uid of createdUserIds) {
      await admin.from("platform_admins").delete().eq("user_id", uid);
      await admin.auth.admin.deleteUser(uid);
    }
  }, 60000);

  it("anon client reads nothing from any tenant or platform table", async () => {
    const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const tables = [
      "colleges",
      "students",
      "fee_records",
      "salary_records",
      "classes",
      "slots",
      "sessions",
      "teachers",
      "enrolments",
      "invoices",
      "notifications",
      "audit_log",
      "subscriptions",
      "subscription_payments",
    ];

    for (const table of tables) {
      const { data } = await anon.from(table).select("*").limit(5);
      expect(data ?? [], `anon must read 0 rows from ${table}`).toHaveLength(0);
    }
  });

  it("RLS strictly isolates Owner A from College B across all tenant tables", async () => {
    const tenantTables = [
      "students",
      "classes",
      "teachers",
      "fee_records",
      "salary_records",
      "slots",
      "sessions",
      "enrolments",
      "invoices",
      "notifications",
    ];

    for (const table of tenantTables) {
      const { data } = await ownerA.client
        .from(table)
        .select("*")
        .eq("college_id", collegeBId);
      expect(data ?? [], `Owner A must see 0 rows in ${table} for College B`).toHaveLength(0);
    }

    const { error: crossInsertErr } = await ownerA.client.from("students").insert({
      college_id: collegeBId,
      full_name: "Cross Tenant Attack",
      guardian_phone: "0779999999",
    });
    expect(crossInsertErr).not.toBeNull();
  });

  it("teachers never read fee_records, students table, other teachers' salaries, or subscriptions", async () => {
    const { data: fees } = await teacherA.client
      .from("fee_records")
      .select("*")
      .eq("college_id", collegeAId);
    expect(fees ?? []).toHaveLength(0);

    const { data: rawStudents } = await teacherA.client
      .from("students")
      .select("*")
      .eq("college_id", collegeAId);
    expect(rawStudents ?? []).toHaveLength(0);

    const { data: subs } = await teacherA.client
      .from("subscriptions")
      .select("*")
      .eq("college_id", collegeAId);
    expect(subs ?? []).toHaveLength(0);

    const { data: otherSalaries } = await teacherA.client
      .from("salary_records")
      .select("*")
      .eq("teacher_id", teacherBRecordId);
    expect(otherSalaries ?? []).toHaveLength(0);

    const { data: allSalariesInCollege } = await teacherA.client
      .from("salary_records")
      .select("id")
      .eq("college_id", collegeBId);
    expect(allSalariesInCollege ?? []).toHaveLength(0);
  });

  it("dual-college teacher sees both memberships and stays isolated per college", async () => {
    const { data: memberships } = await dualTeacher.client
      .from("memberships")
      .select("college_id, role")
      .eq("user_id", dualTeacher.id);
    const collegeIds = (memberships || []).map((m) => m.college_id);
    expect(collegeIds).toContain(collegeAId);
    expect(collegeIds).toContain(collegeBId);

    const { data: fees } = await dualTeacher.client.from("fee_records").select("*");
    expect(fees ?? []).toHaveLength(0);
  });

  it("super admin never reads tenant students, fees, salaries, or timetable", async () => {
    for (const table of ["students", "fee_records", "salary_records", "slots", "sessions", "classes"]) {
      const { data } = await superAdmin.client
        .from(table)
        .select("*")
        .in("college_id", [collegeAId, collegeBId]);
      expect(data ?? [], `Super admin must see 0 rows in ${table}`).toHaveLength(0);
    }
  });

  it("API routes refuse cross-college cookies, query params, bodies, teacher/super-admin access, and locked colleges", async () => {
    const { GET: getStudents, POST: postStudent } = await import("@/app/api/owner/students/route");
    const { GET: getFees } = await import("@/app/api/owner/fees/route");
    const { GET: getSalaries } = await import("@/app/api/owner/salaries/route");
    const { GET: getSub } = await import("@/app/api/owner/subscription/route");

    // 1. Owner A with tcm_college = College B -> 403
    setSessionCookies(ownerA.session, collegeBId);
    const crossCookieRes = await getStudents(new NextRequest("http://localhost/api/owner/students"));
    expect(crossCookieRes.status).toBe(403);

    // 2. Owner A with tcm_college = College A passing collegeId=collegeBId in query -> never returns College B data
    setSessionCookies(ownerA.session, collegeAId);
    const crossQueryRes = await getStudents(
      new NextRequest(`http://localhost/api/owner/students?collegeId=${collegeBId}`)
    );
    expect([200, 403]).toContain(crossQueryRes.status);
    if (crossQueryRes.status === 200) {
      const crossQueryBody = await crossQueryRes.json();
      const returnedIds = (crossQueryBody.students || []).map((s: any) => s.id);
      expect(returnedIds).not.toContain(studentBId);
      expect(returnedIds).toContain(studentAId);
    }

    // 3. Owner A passing college_id = collegeBId in body -> still scoped to College A (studentB unaffected)
    const crossBodyRes = await postStudent(
      new NextRequest("http://localhost/api/owner/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          college_id: collegeBId,
          collegeId: collegeBId,
          fullName: "Scoped Student A",
          guardianPhone: "0771112233",
          gradeId: "",
          yearId: "",
        }),
      })
    );
    expect([201, 400, 403]).toContain(crossBodyRes.status);
    const { data: colBStudents } = await admin
      .from("students")
      .select("full_name")
      .eq("college_id", collegeBId);
    expect((colBStudents || []).some((s) => s.full_name === "Scoped Student A")).toBe(false);

    // 4. Teacher A calling owner fee & salary routes -> 403
    setSessionCookies(teacherA.session, collegeAId);
    expect((await getFees(new NextRequest("http://localhost/api/owner/fees"))).status).toBe(403);
    expect((await getSalaries(new NextRequest("http://localhost/api/owner/salaries"))).status).toBe(403);

    // 5. Super Admin calling owner routes -> 403
    setSessionCookies(superAdmin.session, collegeAId);
    expect((await getStudents(new NextRequest("http://localhost/api/owner/students"))).status).toBe(403);
    expect((await getFees(new NextRequest("http://localhost/api/owner/fees"))).status).toBe(403);

    // 6. Locked college Owner L: owner APIs refused (402/403), EXCEPT Subscription page/API (200)
    setSessionCookies(ownerL.session, collegeLId);
    expect([402, 403]).toContain(
      (await getStudents(new NextRequest("http://localhost/api/owner/students"))).status
    );
    expect([402, 403]).toContain(
      (await getFees(new NextRequest("http://localhost/api/owner/fees"))).status
    );
    const subRes = await getSub();
    if (subRes.status !== 200) {
      throw new Error(`Locked owner subscription failed (${subRes.status}): ${JSON.stringify(await subRes.json())}`);
    }
    expect(subRes.status).toBe(200);

    // Silence unused var lint
    expect(classAId).toBeTruthy();
    expect(classBId).toBeTruthy();
    expect(feeAId).toBeTruthy();
    expect(feeBId).toBeTruthy();
  }, 30000);
});
