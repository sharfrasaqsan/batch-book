import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMonthDisplay } from "../dates.ts";
import { dateToMonthKey, logDbQuery, monthKeyToDate } from "./index.ts";

export interface StudentPaymentsReportData {
  yearId: string;
  month: string;
  monthDisplay: string;
  generatedAt: string;
  classes: Array<{
    classId: string;
    className: string;
    grade: string;
    subject: string;
    teacherName: string;
    paidCount: number;
    totalAmount: number;
    payments: Array<{
      id: string;
      studentId: string;
      studentName: string;
      grade: string;
      amount: number;
      paymentMethod: string;
      receiptNo: string;
      paidAt: string;
    }>;
  }>;
  totalPaidCount: number;
  totalCollected: number;
}

export interface PendingFeesReportData {
  yearId: string;
  month: string;
  monthDisplay: string;
  generatedAt: string;
  students: Array<{
    studentId: string;
    studentName: string;
    grade: string;
    school: string;
    guardianName: string;
    guardianPhone: string;
    classesPending: Array<{
      classId: string;
      className: string;
      month: string;
      amount: number;
    }>;
    monthlyTuitionPending: number;
    admissionFeePending: number;
    totalPending: number;
  }>;
  totalStudentsPending: number;
  totalPendingAmount: number;
  totalTuitionUnpaid: number;
  totalAdmissionUnpaid: number;
  grandTotalPending: number;
}

export interface TeacherSalaryReportData {
  yearId: string;
  month: string;
  monthDisplay: string;
  generatedAt: string;
  teachers: Array<{
    teacherId: string;
    teacherName: string;
    totalAmount: number;
    paidAmount: number;
    readyAmount: number;
    onHoldAmount: number;
    classes: Array<{
      classId: string;
      className: string;
      studentCount: number;
      heldSessions: number;
      requiredSessions: number;
      amount: number;
      status: string;
      invoiceNo?: string;
      depositDate?: string;
    }>;
  }>;
  totalSalaries: number;
  totalPaid: number;
  totalReady: number;
  totalOnHold: number;
  grandTotalSalary: number;
  totalReadyAmount: number;
  totalPaidAmount: number;
  totalOnHoldAmount: number;
}

export interface MonthSummaryReportData {
  yearId: string;
  month: string;
  monthDisplay: string;
  generatedAt: string;
  expectedTuition: number;
  collectedTuition: number;
  cashCollected: number;
  bankCollected: number;
  pendingTuition: number;
  totalTeacherSalaries: number;
  salariesPaid: number;
  salariesReady: number;
  salariesOnHold: number;
  netCollegeIncome: number;
  financials: {
    totalCollected: number;
    collectionRate: number;
    totalUnpaid: number;
    totalTeacherShare: number;
    totalSalaryPaid: number;
    ownerShare: number;
  };
  classesPerformance: Array<{
    classId: string;
    className: string;
    teacherName: string;
    studentCount: number;
    heldSessions: number;
    requiredSessions: number;
    completionRate: number;
    salaryStatus: string;
    tuitionExpected: number;
    teacherShare: number;
    totalFeesExpected: number;
    totalTeacherShare: number;
  }>;
}

export async function fetchCollegeBranding(
  supabase: SupabaseClient,
  collegeId: string
): Promise<{
  name: string;
  address: string;
  phone: string;
  email: string;
  logoPath: string | null;
  logoUrl: string | null;
}> {
  const { data: col } = await supabase
    .from("colleges")
    .select("name, address, phone, email, logo_path")
    .eq("id", collegeId)
    .maybeSingle();

  let logoUrl: string | null = null;
  if (col?.logo_path) {
    const { data: signed } = await supabase.storage
      .from("college-assets")
      .createSignedUrl(col.logo_path, 300);
    logoUrl = signed?.signedUrl ?? null;
  }

  return {
    name: col?.name || "Tutorial College",
    address: col?.address || "",
    phone: col?.phone || "",
    email: col?.email || "",
    logoPath: col?.logo_path ?? null,
    logoUrl,
  };
}

export async function getSupabaseStudentPaymentsReport(
  supabase: SupabaseClient,
  collegeId: string,
  yearLabel: string,
  monthKey: string
) {
  const monthDate = monthKeyToDate(monthKey);
  logDbQuery("reports:student-payments", { collegeId, monthKey });

  const { data } = await supabase
    .from("fee_records")
    .select(
      "id, student_id, class_id, amount, method, receipt_no, paid_at, students(full_name), classes(id, name, grades(name), subjects(name), teachers(full_name))"
    )
    .eq("college_id", collegeId)
    .eq("month", monthDate)
    .eq("status", "paid")
    .order("paid_at", { ascending: false });

  const groupMap = new Map<string, any>();
  let totalPaidCount = 0;
  let totalCollected = 0;

  for (const r of (data || []) as any[]) {
    const amt = Number(r.amount || 0);
    totalPaidCount++;
    totalCollected += amt;

    if (!groupMap.has(r.class_id)) {
      groupMap.set(r.class_id, {
        classId: r.class_id,
        className: r.classes?.name || "",
        grade: r.classes?.grades?.name || "",
        subject: r.classes?.subjects?.name || "",
        teacherName: r.classes?.teachers?.full_name || "",
        paidCount: 0,
        totalAmount: 0,
        payments: [],
      });
    }
    const g = groupMap.get(r.class_id);
    g.paidCount++;
    g.totalAmount += amt;
    g.payments.push({
      id: r.id,
      studentId: r.student_id,
      studentName: r.students?.full_name || "",
      grade: g.grade,
      amount: amt,
      paymentMethod: r.method || "cash",
      receiptNo: r.receipt_no || "",
      paidAt: r.paid_at || "",
    });
  }

  return {
    yearId: yearLabel,
    month: monthKey,
    monthDisplay: formatMonthDisplay(monthKey),
    generatedAt: new Date().toISOString(),
    classes: Array.from(groupMap.values()),
    totalPaidCount,
    totalCollected,
  };
}

export async function getSupabasePendingFeesReport(
  supabase: SupabaseClient,
  collegeId: string,
  yearLabel: string,
  monthKey: string
) {
  const monthDate = monthKeyToDate(monthKey);
  logDbQuery("reports:pending-fees", { collegeId, monthKey });

  const [{ data: unpaidRows }, { data: unpaidAdm }] = await Promise.all([
    supabase
      .from("fee_records")
      .select(
        "student_id, class_id, month, amount, students(full_name, school, guardian_name, guardian_phone), classes(name)"
      )
      .eq("college_id", collegeId)
      .eq("month", monthDate)
      .eq("status", "unpaid"),
    supabase
      .from("students")
      .select("id, full_name, school, guardian_name, guardian_phone, admission_amount")
      .eq("college_id", collegeId)
      .eq("admission_status", "unpaid"),
  ]);

  const byStudent = new Map<string, any>();

  for (const r of (unpaidRows || []) as any[]) {
    const amt = Number(r.amount || 0);
    if (!byStudent.has(r.student_id)) {
      byStudent.set(r.student_id, {
        studentId: r.student_id,
        studentName: r.students?.full_name || "",
        grade: "",
        school: r.students?.school || "",
        guardianName: r.students?.guardian_name || "",
        guardianPhone: r.students?.guardian_phone || "",
        classesPending: [],
        monthlyTuitionPending: 0,
        admissionFeePending: 0,
        totalPending: 0,
      });
    }
    const st = byStudent.get(r.student_id);
    st.classesPending.push({
      classId: r.class_id,
      className: r.classes?.name || "",
      month: dateToMonthKey(r.month),
      amount: amt,
    });
    st.monthlyTuitionPending += amt;
    st.totalPending += amt;
  }

  for (const s of unpaidAdm || []) {
    const admAmt = Number(s.admission_amount || 0);
    if (admAmt <= 0) continue;
    if (!byStudent.has(s.id)) {
      byStudent.set(s.id, {
        studentId: s.id,
        studentName: s.full_name,
        grade: "",
        school: s.school,
        guardianName: s.guardian_name,
        guardianPhone: s.guardian_phone,
        classesPending: [],
        monthlyTuitionPending: 0,
        admissionFeePending: admAmt,
        totalPending: admAmt,
      });
    } else {
      const st = byStudent.get(s.id);
      st.admissionFeePending = admAmt;
      st.totalPending += admAmt;
    }
  }

  const students = Array.from(byStudent.values()).sort((a, b) =>
    a.studentName.localeCompare(b.studentName)
  );

  const totalTuitionUnpaid = students.reduce((s, x) => s + x.monthlyTuitionPending, 0);
  const totalAdmissionUnpaid = students.reduce((s, x) => s + x.admissionFeePending, 0);
  const totalPendingAmount = students.reduce((s, x) => s + x.totalPending, 0);

  return {
    yearId: yearLabel,
    month: monthKey,
    monthDisplay: formatMonthDisplay(monthKey),
    generatedAt: new Date().toISOString(),
    students,
    totalStudentsPending: students.length,
    totalPendingAmount,
    totalTuitionUnpaid,
    totalAdmissionUnpaid,
    grandTotalPending: totalPendingAmount,
  };
}

export async function getSupabaseTeacherSalaryReport(
  supabase: SupabaseClient,
  collegeId: string,
  yearLabel: string,
  monthKey: string
) {
  const monthDate = monthKeyToDate(monthKey);
  logDbQuery("reports:teacher-salary", { collegeId, monthKey });

  const { data } = await supabase
    .from("salary_records")
    .select(
      "teacher_id, class_id, student_count, amount, required, held, status, teachers(full_name), classes(name), invoices(invoice_no, deposit_date)"
    )
    .eq("college_id", collegeId)
    .eq("month", monthDate);

  const byTeacher = new Map<string, any>();
  let totalSalaries = 0;
  let totalPaid = 0;
  let totalReady = 0;
  let totalOnHold = 0;

  for (const r of (data || []) as any[]) {
    const amt = Number(r.amount || 0);
    totalSalaries += amt;
    if (r.status === "paid") totalPaid += amt;
    else if (r.status === "ready") totalReady += amt;
    else totalOnHold += amt;

    if (!byTeacher.has(r.teacher_id)) {
      byTeacher.set(r.teacher_id, {
        teacherId: r.teacher_id,
        teacherName: r.teachers?.full_name || "",
        totalAmount: 0,
        paidAmount: 0,
        readyAmount: 0,
        onHoldAmount: 0,
        classes: [],
      });
    }
    const t = byTeacher.get(r.teacher_id);
    t.totalAmount += amt;
    if (r.status === "paid") t.paidAmount += amt;
    else if (r.status === "ready") t.readyAmount += amt;
    else t.onHoldAmount += amt;

    t.classes.push({
      classId: r.class_id,
      className: r.classes?.name || "",
      studentCount: r.student_count,
      heldSessions: r.held,
      requiredSessions: r.required,
      amount: amt,
      status: r.status === "on_hold" ? "onHold" : r.status,
      invoiceNo: r.invoices?.invoice_no ?? undefined,
      depositDate: r.invoices?.deposit_date ?? undefined,
    });
  }

  return {
    yearId: yearLabel,
    month: monthKey,
    monthDisplay: formatMonthDisplay(monthKey),
    generatedAt: new Date().toISOString(),
    teachers: Array.from(byTeacher.values()),
    totalSalaries,
    totalPaid,
    totalReady,
    totalOnHold,
    grandTotalSalary: totalSalaries,
    totalReadyAmount: totalReady,
    totalPaidAmount: totalPaid,
    totalOnHoldAmount: totalOnHold,
  };
}

export async function getSupabaseMonthSummaryReport(
  supabase: SupabaseClient,
  collegeId: string,
  yearLabel: string,
  monthKey: string
) {
  const monthDate = monthKeyToDate(monthKey);
  logDbQuery("reports:month-summary", { collegeId, monthKey });

  const [{ data: fees }, { data: salaries }] = await Promise.all([
    supabase
      .from("fee_records")
      .select("amount, status, method")
      .eq("college_id", collegeId)
      .eq("month", monthDate),
    supabase
      .from("salary_records")
      .select("amount, status")
      .eq("college_id", collegeId)
      .eq("month", monthDate),
  ]);

  let expectedTuition = 0;
  let collectedTuition = 0;
  let cashCollected = 0;
  let bankCollected = 0;
  let pendingTuition = 0;

  for (const f of fees || []) {
    const amt = Number(f.amount || 0);
    expectedTuition += amt;
    if (f.status === "paid") {
      collectedTuition += amt;
      if (f.method === "bank") bankCollected += amt;
      else cashCollected += amt;
    } else {
      pendingTuition += amt;
    }
  }

  let totalTeacherSalaries = 0;
  let salariesPaid = 0;
  let salariesReady = 0;
  let salariesOnHold = 0;

  for (const s of salaries || []) {
    const amt = Number(s.amount || 0);
    totalTeacherSalaries += amt;
    if (s.status === "paid") salariesPaid += amt;
    else if (s.status === "ready") salariesReady += amt;
    else salariesOnHold += amt;
  }

  const collectionRate =
    expectedTuition > 0 ? Math.round((collectedTuition / expectedTuition) * 100) : 0;

  return {
    yearId: yearLabel,
    month: monthKey,
    monthDisplay: formatMonthDisplay(monthKey),
    generatedAt: new Date().toISOString(),
    expectedTuition,
    collectedTuition,
    cashCollected,
    bankCollected,
    pendingTuition,
    totalTeacherSalaries,
    salariesPaid,
    salariesReady,
    salariesOnHold,
    netCollegeIncome: collectedTuition - salariesPaid,
    financials: {
      totalCollected: collectedTuition,
      collectionRate,
      totalUnpaid: pendingTuition,
      totalTeacherShare: totalTeacherSalaries,
      totalSalaryPaid: salariesPaid,
      ownerShare: Math.max(0, collectedTuition - totalTeacherSalaries),
    },
    classesPerformance: [],
  };
}
