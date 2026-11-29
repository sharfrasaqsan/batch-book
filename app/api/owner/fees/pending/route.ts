import { NextRequest, NextResponse } from "next/server";
import { FieldPath } from "firebase-admin/firestore";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { formatColomboPattern } from "@/lib/dates";
import { getSafeApiError } from "@/lib/server-cache";
import type { FeeRecord, Student } from "@/types";

/**
 * GET /api/owner/fees/pending
 * Pending View: Lists unpaid students for a chosen month AND earlier months (arrears).
 * Includes guardian name and phone as tap-to-call links.
 * Shows unpaid admission fees separately.
 */
export async function GET(request: NextRequest) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = searchParams.get("yearId") || cookieYear || "2026";
    const currentMonth = formatColomboPattern(new Date(), "yyyy-MM");
    const upToMonth = searchParams.get("upToMonth") || currentMonth;

    // 1. Query only unpaid fees and unpaid-admission students in parallel (no full students scan!)
    const [feesSnap, unpaidAdmSnap] = await Promise.all([
      adminDb
        .collection("years")
        .doc(yearId)
        .collection("fees")
        .where("status", "==", "unpaid")
        .get(),
      adminDb
        .collection("students")
        .where("admissionFee.status", "==", "unpaid")
        .get(),
    ]);

    const studentsMap = new Map<string, Student>();
    unpaidAdmSnap.forEach((doc) => {
      studentsMap.set(doc.id, { id: doc.id, ...doc.data() } as Student);
    });

    // Collect studentIds referenced by unpaid tuition fees upToMonth that aren't already fetched
    const missingStudentIds = new Set<string>();
    feesSnap.forEach((doc) => {
      const fee = doc.data() as FeeRecord;
      if (fee.month && fee.month <= upToMonth && fee.studentId && !studentsMap.has(fee.studentId)) {
        missingStudentIds.add(fee.studentId);
      }
    });

    // Batch fetch missing students in chunks of 30 using FieldPath.documentId()
    const missingIdsArr = Array.from(missingStudentIds);
    const chunkPromises: Promise<FirebaseFirestore.QuerySnapshot>[] = [];
    for (let i = 0; i < missingIdsArr.length; i += 30) {
      const chunk = missingIdsArr.slice(i, i + 30);
      chunkPromises.push(
        adminDb.collection("students").where(FieldPath.documentId(), "in", chunk).get()
      );
    }
    if (chunkPromises.length > 0) {
      const chunkSnaps = await Promise.all(chunkPromises);
      for (const snap of chunkSnaps) {
        snap.forEach((doc) => {
          studentsMap.set(doc.id, { id: doc.id, ...doc.data() } as Student);
        });
      }
    }

    // Group unpaid fees by student
    const studentUnpaidMap = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        school: string;
        guardianName: string;
        guardianPhone: string;
        studentPhone?: string;
        grade: string;
        totalPendingAmount: number;
        unpaidFees: Array<{
          id: string;
          month: string;
          classId: string;
          className: string;
          amount: number;
          teacherShare: number;
        }>;
      }
    >();

    let totalPendingTuition = 0;

    feesSnap.forEach((doc) => {
      const fee = doc.data() as FeeRecord & { className?: string; grade?: string };
      // Include only records where month <= upToMonth
      if (!fee.month || fee.month > upToMonth) return;

      const studentId = fee.studentId;
      const student = studentsMap.get(studentId);

      if (!studentUnpaidMap.has(studentId)) {
        studentUnpaidMap.set(studentId, {
          studentId,
          studentName: fee.studentName || student?.name || "Student",
          school: student?.school || "",
          guardianName: student?.guardianName || "Guardian",
          guardianPhone: student?.guardianPhone || "",
          studentPhone: student?.studentPhone,
          grade: fee.grade || student?.gradesByYear?.[yearId] || "Grade 10",
          totalPendingAmount: 0,
          unpaidFees: [],
        });
      }

      const remaining = Math.max(0, (fee.amount || 0) - (fee.paidAmount || 0));
      if (remaining <= 0) return;

      const entry = studentUnpaidMap.get(studentId)!;
      entry.totalPendingAmount += remaining;
      totalPendingTuition += remaining;
      entry.unpaidFees.push({
        id: doc.id,
        month: fee.month,
        classId: fee.classId,
        className: fee.className || "Class Fee",
        amount: remaining,
        teacherShare: fee.teacherShare,
      });
    });

    // Sort unpaid fees inside each student by month ascending
    const pendingStudentsList = Array.from(studentUnpaidMap.values());
    for (const s of pendingStudentsList) {
      s.unpaidFees.sort((a, b) => a.month.localeCompare(b.month));
    }
    // Sort students by total pending amount descending
    pendingStudentsList.sort((a, b) => b.totalPendingAmount - a.totalPendingAmount);

    // 3. Find students with unpaid admission fee
    const unpaidAdmissionStudents: Array<{
      studentId: string;
      studentName: string;
      school: string;
      guardianName: string;
      guardianPhone: string;
      grade: string;
      amount: number;
      joinedAt: string;
    }> = [];

    let totalUnpaidAdmissionAmount = 0;

    for (const [sId, student] of studentsMap.entries()) {
      if (student.active !== false && student.admissionFee?.status === "unpaid") {
        const amt = student.admissionFee.amount || 2500;
        totalUnpaidAdmissionAmount += amt;
        unpaidAdmissionStudents.push({
          studentId: sId,
          studentName: student.name,
          school: student.school || "",
          guardianName: student.guardianName,
          guardianPhone: student.guardianPhone,
          grade: student.gradesByYear?.[yearId] || "Grade 10",
          amount: amt,
          joinedAt: student.joinedAt,
        });
      }
    }

    unpaidAdmissionStudents.sort((a, b) => a.studentName.localeCompare(b.studentName));

    return NextResponse.json({
      upToMonth,
      yearId,
      totalPendingTuition,
      totalUnpaidAdmissionAmount,
      pendingStudentsCount: pendingStudentsList.length,
      unpaidAdmissionsCount: unpaidAdmissionStudents.length,
      pendingStudents: pendingStudentsList,
      unpaidAdmissionStudents,
    });
  } catch (error: any) {
    console.error("GET /api/owner/fees/pending error:", error);
    const { status, message } = getSafeApiError(error, "Failed to load pending fees.");
    return NextResponse.json({ error: message }, { status });
  }
}
