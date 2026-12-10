import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CreateStudentSchema } from "@/lib/students";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { logDbQuery, monthKeyToDate } from "@/lib/db";
import { getCurrentMonthKey } from "@/lib/dates";
import { checkStudentCapacity } from "@/lib/subscriptions";

const PAGE_SIZE = 50;

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
    if (!yearRec) {
      return NextResponse.json(
        { error: "No active academic year found for this college." },
        { status: 400 }
      );
    }

    const search = (searchParams.get("q") || searchParams.get("search") || "").trim();
    const cursor = searchParams.get("cursor");
    const limit = Math.min(
      PAGE_SIZE,
      Math.max(1, parseInt(searchParams.get("limit") || String(PAGE_SIZE), 10) || PAGE_SIZE)
    );

    logDbQuery("students:GET", { collegeId: ctx.collegeId, year: yearRec.label, limit, hasCursor: Boolean(cursor) });

    let query = supabase
      .from("students")
      .select(
        "id, full_name, school, address, guardian_name, guardian_phone, phone, joined_at, admission_amount, admission_status, admission_method, admission_paid_at, created_at, updated_at"
      )
      .eq("college_id", ctx.collegeId)
      .order("full_name", { ascending: true })
      .order("id", { ascending: true })
      .limit(limit + 1);

    if (search) {
      const escaped = search.replace(/[%_,]/g, "");
      query = query.or(
        `full_name.ilike.%${escaped}%,guardian_name.ilike.%${escaped}%,guardian_phone.ilike.%${escaped}%`
      );
    }

    if (cursor) {
      try {
        const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
        if (decoded?.name && decoded?.id) {
          query = query.or(
            `full_name.gt.${decoded.name},and(full_name.eq.${decoded.name},id.gt.${decoded.id})`
          );
        }
      } catch {
        // Ignore malformed cursor
      }
    }

    const { data: rows, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const hasMore = (rows || []).length > limit;
    const pageRows = (rows || []).slice(0, limit);
    const studentIds = pageRows.map((r) => r.id);

    // Fetch year grades & enrolment counts in 2 small indexed queries for this page only
    const gradeByStudent = new Map<string, { gradeName: string; status: string }>();
    const classCountByStudent = new Map<string, number>();

    if (studentIds.length > 0) {
      const [{ data: syRows }, { data: enrRows }] = await Promise.all([
        supabase
          .from("student_years")
          .select("student_id, status, grades!inner(name)")
          .eq("college_id", ctx.collegeId)
          .eq("year_id", yearRec.id)
          .in("student_id", studentIds),
        supabase
          .from("enrolments")
          .select("student_id")
          .eq("college_id", ctx.collegeId)
          .in("student_id", studentIds),
      ]);

      for (const sy of syRows || []) {
        const g = (sy as any).grades;
        gradeByStudent.set(sy.student_id, {
          gradeName: g?.name || "Not Enrolled",
          status: sy.status,
        });
      }
      for (const e of enrRows || []) {
        classCountByStudent.set(e.student_id, (classCountByStudent.get(e.student_id) || 0) + 1);
      }
    }

    const students = pageRows.map((s) => {
      const sy = gradeByStudent.get(s.id);
      return {
        id: s.id,
        name: s.full_name,
        school: s.school,
        address: s.address,
        guardianName: s.guardian_name,
        guardianPhone: s.guardian_phone,
        studentPhone: s.phone ?? undefined,
        joinedAt: s.joined_at,
        grade: sy?.gradeName || "Not Enrolled",
        yearStatus: sy?.status || "active",
        classCount: classCountByStudent.get(s.id) || 0,
        admissionFee: {
          amount: Number(s.admission_amount ?? 0),
          status:
            s.admission_status === "not_applicable"
              ? "notApplicable"
              : s.admission_status,
          method: s.admission_method ?? undefined,
          paidDate: s.admission_paid_at ?? undefined,
        },
        active: true,
        createdAt: s.created_at,
        updatedAt: s.updated_at,
      };
    });

    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? Buffer.from(
            JSON.stringify({ name: last.full_name, id: last.id }),
            "utf8"
          ).toString("base64url")
        : null;

    return NextResponse.json({
      students,
      nextCursor,
      hasMore,
      pageSize: PAGE_SIZE,
      yearId: yearRec.label,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load students." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const body = await request.json();

    const parsed = CreateStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid student data." },
        { status: 400 }
      );
    }

    const requestedYear =
      body.yearId || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
    if (!yearRec) {
      return NextResponse.json(
        { error: "No active academic year found." },
        { status: 400 }
      );
    }

    const capacity = await checkStudentCapacity(supabase, ctx.collegeId);
    if (capacity.atOrOverLimit) {
      return NextResponse.json(
        {
          error: `Student limit reached (${capacity.currentCount}/${capacity.maxStudents}) for your current subscription plan. Please upgrade your plan in More → Subscription.`,
        },
        { status: 403 }
      );
    }

    const d = parsed.data;
    const admStatusRaw = d.admissionFee?.status ?? "unpaid";
    const admissionStatus =
      admStatusRaw === "notApplicable" ? "not_applicable" : admStatusRaw;

    // Resolve grade_id in this college
    const { data: gradeRow } = await supabase
      .from("grades")
      .select("id, name")
      .eq("college_id", ctx.collegeId)
      .eq("name", d.grade.trim())
      .maybeSingle();

    if (!gradeRow) {
      return NextResponse.json(
        { error: `Grade "${d.grade}" not found in this college.` },
        { status: 400 }
      );
    }

    const { data: student, error: insertErr } = await supabase
      .from("students")
      .insert({
        college_id: ctx.collegeId,
        full_name: d.name.trim(),
        school: d.school?.trim() || "",
        address: d.address?.trim() || "",
        guardian_name: d.guardianName.trim(),
        guardian_phone: d.guardianPhone.trim(),
        phone: d.studentPhone?.trim() || null,
        admission_amount: d.admissionFee?.amount ?? 0,
        admission_status: admissionStatus,
        admission_method: admissionStatus === "paid" ? d.admissionFee?.method || "cash" : null,
        admission_paid_at: admissionStatus === "paid" ? new Date().toISOString() : null,
      })
      .select("id, full_name, joined_at, created_at")
      .single();

    if (insertErr || !student) {
      return NextResponse.json(
        { error: insertErr?.message || "Failed to create student." },
        { status: 400 }
      );
    }

    const { error: syErr } = await supabase.from("student_years").insert({
      college_id: ctx.collegeId,
      year_id: yearRec.id,
      student_id: student.id,
      grade_id: gradeRow.id,
      status: "active",
    });

    if (syErr) {
      await supabase
        .from("students")
        .delete()
        .eq("college_id", ctx.collegeId)
        .eq("id", student.id);
      return NextResponse.json({ error: syErr.message }, { status: 400 });
    }

    if (d.enrolledClassIds && d.enrolledClassIds.length > 0) {
      const joinedMonthDate = monthKeyToDate(getCurrentMonthKey());
      const enrolRows = d.enrolledClassIds.map((classId) => ({
        college_id: ctx.collegeId,
        class_id: classId,
        student_id: student.id,
        joined_month: joinedMonthDate,
      }));
      const { error: enrolErr } = await supabase
        .from("enrolments")
        .upsert(enrolRows, {
          onConflict: "college_id,class_id,student_id",
          ignoreDuplicates: true,
        });
      if (enrolErr) {
        await supabase
          .from("students")
          .delete()
          .eq("college_id", ctx.collegeId)
          .eq("id", student.id);
        return NextResponse.json({ error: enrolErr.message }, { status: 400 });
      }
    }

    const newCount = capacity.currentCount + 1;
    const capacityWarning =
      capacity.maxStudents && newCount / capacity.maxStudents >= 0.9
        ? `Approaching plan student limit: ${newCount}/${capacity.maxStudents} students (${Math.round(
            (newCount / capacity.maxStudents) * 100
          )}%).`
        : null;

    return NextResponse.json(
      {
        success: true,
        capacityWarning,
        student: {
          id: student.id,
          name: student.full_name,
          grade: gradeRow.name,
          joinedAt: student.joined_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to register student." }, { status: 500 });
  }
}
