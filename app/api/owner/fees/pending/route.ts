import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentMonthKey } from "@/lib/dates";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);
    const monthKey = searchParams.get("month") || getCurrentMonthKey();
    const monthDate = monthKeyToDate(monthKey);

    logDbQuery("owner/fees/pending:GET", { collegeId: ctx.collegeId, month: monthKey });

    const [{ data: feeRows, error: feeErr }, { data: admStudents, error: admErr }] =
      await Promise.all([
        supabase
          .from("fee_records")
          .select(
            "id, student_id, class_id, month, amount, students!inner(id, full_name, school, guardian_name, guardian_phone), classes!inner(id, name)"
          )
          .eq("college_id", ctx.collegeId)
          .eq("month", monthDate)
          .eq("status", "unpaid"),
        supabase
          .from("students")
          .select("id, full_name, school, guardian_name, guardian_phone, admission_amount")
          .eq("college_id", ctx.collegeId)
          .eq("admission_status", "unpaid"),
      ]);

    if (feeErr || admErr) {
      return NextResponse.json(
        { error: feeErr?.message || admErr?.message || "Failed to load pending fees." },
        { status: 500 }
      );
    }

    const byStudent = new Map<string, any>();

    for (const f of (feeRows || []) as any[]) {
      const st = f.students;
      if (!byStudent.has(f.student_id)) {
        byStudent.set(f.student_id, {
          studentId: f.student_id,
          studentName: st?.full_name || "",
          school: st?.school || "",
          guardianName: st?.guardian_name || "",
          guardianPhone: st?.guardian_phone || "",
          classesPending: [],
          monthlyTuitionPending: 0,
          admissionFeePending: 0,
          totalPending: 0,
        });
      }
      const entry = byStudent.get(f.student_id);
      const amt = Number(f.amount || 0);
      entry.classesPending.push({
        id: f.id,
        classId: f.class_id,
        className: f.classes?.name || "",
        month: dateToMonthKey(f.month),
        amount: amt,
      });
      entry.monthlyTuitionPending += amt;
      entry.totalPending += amt;
    }

    for (const s of admStudents || []) {
      const admAmt = Number(s.admission_amount || 0);
      if (admAmt <= 0) continue;
      if (!byStudent.has(s.id)) {
        byStudent.set(s.id, {
          studentId: s.id,
          studentName: s.full_name,
          school: s.school,
          guardianName: s.guardian_name,
          guardianPhone: s.guardian_phone,
          classesPending: [],
          monthlyTuitionPending: 0,
          admissionFeePending: admAmt,
          totalPending: admAmt,
        });
      } else {
        const entry = byStudent.get(s.id);
        entry.admissionFeePending = admAmt;
        entry.totalPending += admAmt;
      }
    }

    const pending = Array.from(byStudent.values()).sort((a, b) =>
      a.studentName.localeCompare(b.studentName)
    );

    return NextResponse.json({
      pending,
      month: monthKey,
      totalPendingAmount: pending.reduce((s, p) => s + p.totalPending, 0),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load pending fees." }, { status: 500 });
  }
}
