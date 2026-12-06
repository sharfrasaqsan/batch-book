import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { buildCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

type ExportType = "students" | "classes" | "enrolments" | "fees" | "salaries";
const VALID_TYPES = new Set<ExportType>([
  "students",
  "classes",
  "enrolments",
  "fees",
  "salaries",
]);

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);

    const typeParam = (searchParams.get("type") || "").trim().toLowerCase() as ExportType;
    if (!VALID_TYPES.has(typeParam)) {
      return NextResponse.json(
        { error: "Invalid export type. Use students, classes, enrolments, fees, or salaries." },
        { status: 400 }
      );
    }

    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
    if (!yearRec) {
      return NextResponse.json({ error: "Academic year not found." }, { status: 404 });
    }

    let csv = "";

    if (typeParam === "students") {
      const { data, error } = await supabase
        .from("student_years")
        .select(
          "status, grades(name), students!inner(id, full_name, school, guardian_name, guardian_phone, phone, admission_amount, admission_status, admission_method, joined_at)"
        )
        .eq("college_id", ctx.collegeId)
        .eq("year_id", yearRec.id)
        .order("created_at", { ascending: true });

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      csv = buildCsv(
        [
          "Student ID",
          "Full Name",
          "Grade",
          "Year Status",
          "School",
          "Guardian Name",
          "Guardian Phone",
          "Student Phone",
          "Admission Amount (LKR)",
          "Admission Status",
          "Admission Method",
          "Joined At",
        ],
        (data || []).map((row: any) => [
          row.students?.id,
          row.students?.full_name,
          row.grades?.name,
          row.status,
          row.students?.school,
          row.students?.guardian_name,
          row.students?.guardian_phone,
          row.students?.phone,
          row.students?.admission_amount,
          row.students?.admission_status,
          row.students?.admission_method,
          row.students?.joined_at,
        ])
      );
    } else if (typeParam === "classes") {
      const { data, error } = await supabase
        .from("classes")
        .select("id, name, grades(name), subjects(name), teachers(full_name), created_at")
        .eq("college_id", ctx.collegeId)
        .eq("year_id", yearRec.id)
        .order("name", { ascending: true });

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      csv = buildCsv(
        ["Class ID", "Class Name", "Grade", "Subject", "Teacher", "Created At"],
        (data || []).map((row: any) => [
          row.id,
          row.name,
          row.grades?.name,
          row.subjects?.name,
          row.teachers?.full_name,
          row.created_at,
        ])
      );
    } else if (typeParam === "enrolments") {
      const { data, error } = await supabase
        .from("enrolments")
        .select(
          "id, joined_month, created_at, students(full_name, guardian_phone), classes!inner(name, year_id)"
        )
        .eq("college_id", ctx.collegeId)
        .eq("classes.year_id", yearRec.id)
        .order("created_at", { ascending: true });

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      csv = buildCsv(
        ["Enrolment ID", "Class Name", "Student Name", "Guardian Phone", "Joined Month", "Created At"],
        (data || []).map((row: any) => [
          row.id,
          row.classes?.name,
          row.students?.full_name,
          row.students?.guardian_phone,
          row.joined_month,
          row.created_at,
        ])
      );
    } else if (typeParam === "fees") {
      const { data, error } = await supabase
        .from("fee_records")
        .select(
          "id, month, amount, teacher_share, status, method, receipt_no, paid_at, students(full_name), classes!inner(name, year_id)"
        )
        .eq("college_id", ctx.collegeId)
        .eq("classes.year_id", yearRec.id)
        .order("month", { ascending: true });

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      csv = buildCsv(
        [
          "Fee ID",
          "Month",
          "Class Name",
          "Student Name",
          "Amount (LKR)",
          "Teacher Share (LKR)",
          "Status",
          "Method",
          "Receipt No",
          "Paid At",
        ],
        (data || []).map((row: any) => [
          row.id,
          row.month,
          row.classes?.name,
          row.students?.full_name,
          row.amount,
          row.teacher_share,
          row.status,
          row.method,
          row.receipt_no,
          row.paid_at,
        ])
      );
    } else if (typeParam === "salaries") {
      const { data, error } = await supabase
        .from("salary_records")
        .select(
          "id, month, student_count, amount, required, held, status, teachers(full_name), classes!inner(name, year_id)"
        )
        .eq("college_id", ctx.collegeId)
        .eq("classes.year_id", yearRec.id)
        .order("month", { ascending: true });

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      csv = buildCsv(
        [
          "Salary ID",
          "Month",
          "Teacher",
          "Class Name",
          "Students",
          "Amount (LKR)",
          "Sessions Held",
          "Sessions Required",
          "Status",
        ],
        (data || []).map((row: any) => [
          row.id,
          row.month,
          row.teachers?.full_name,
          row.classes?.name,
          row.student_count,
          row.amount,
          row.held,
          row.required,
          row.status,
        ])
      );
    }

    const safeYear = yearRec.label.replace(/[^a-zA-Z0-9_-]/g, "");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${typeParam}-${safeYear}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to export data." }, { status: 500 });
  }
}
