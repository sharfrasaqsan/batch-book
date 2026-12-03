import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { formatColomboPattern } from "@/lib/dates";
import { recalculateClassSalary } from "@/lib/salary-recalc";
import { invalidateServerCachePrefix } from "@/lib/server-cache";

interface RouteParams {
  params: Promise<{ id: string; studentId: string }>;
}

/**
 * DELETE /api/owner/classes/[id]/enrolments/[studentId]
 * Removes a student from a class.
 * Rule: Removing a student from a class removes ONLY unpaid records for later months.
 * Past records, current month records, and any paid records are strictly preserved.
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  const { id, studentId } = await params;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = searchParams.get("yearId") || cookieYear || "2026";

    const classRef = adminDb
      .collection("years")
      .doc(yearId)
      .collection("classes")
      .doc(id);

    const enrolmentRef = classRef.collection("enrolments").doc(studentId);
    const rosterRef = adminDb.collection("years").doc(yearId).collection("roster").doc(studentId);
    const now = new Date().toISOString();

    const txResult = await adminDb.runTransaction(async (tx) => {
      const [existing, classDoc, rosterDoc] = await Promise.all([
        tx.get(enrolmentRef),
        tx.get(classRef),
        tx.get(rosterRef),
      ]);
      if (!existing.exists) return null;

      const cData = classDoc.exists ? classDoc.data() : null;
      const className = cData?.name || (cData ? `${cData.grade} ${cData.subject}` : "");
      const currentCount = cData?.enrolledStudentCount ?? cData?.studentCount ?? 1;
      const remainingCount = Math.max(0, currentCount - 1);

      tx.delete(enrolmentRef);
      if (classDoc.exists) {
        tx.update(classRef, {
          enrolledStudentCount: remainingCount,
          studentCount: remainingCount,
          updatedAt: now,
        });
      }
      if (rosterDoc.exists) {
        const rData = rosterDoc.data() || {};
        const nextClassCount = Math.max(0, (rData.classCount ?? 1) - 1);
        tx.update(rosterRef, {
          classCount: nextClassCount,
          ...(className ? { classNames: FieldValue.arrayRemove(className) } : {}),
          updatedAt: now,
        });
      }

      return { cData, remainingCount };
    });

    if (!txResult) {
      return NextResponse.json({ error: "Enrolment record not found." }, { status: 404 });
    }

    // Remove only unpaid fee records for later months
    const currentMonth = formatColomboPattern(new Date(), "yyyy-MM");
    const feesSnap = await adminDb
      .collection("years")
      .doc(yearId)
      .collection("fees")
      .where("classId", "==", id)
      .where("studentId", "==", studentId)
      .where("status", "==", "unpaid")
      .get();

    let removedLaterFeesCount = 0;
    const batch = adminDb.batch();
    feesSnap.forEach((doc) => {
      const feeData = doc.data();
      if (feeData.month && feeData.month > currentMonth) {
        batch.delete(doc.ref);
        removedLaterFeesCount++;
      }
    });

    if (removedLaterFeesCount > 0) {
      await batch.commit();
    }

    invalidateServerCachePrefix(`owner:classes:${yearId}`);
    invalidateServerCachePrefix(`owner:students:${yearId}`);

    // Recalculate salary for this class and currentMonth
    try {
      const cData = txResult.cData;
      if (cData?.teacherId) {
        await recalculateClassSalary(
          yearId,
          cData.teacherId,
          id,
          currentMonth
        );
      }
    } catch (recalcErr) {
      console.error("Salary recalc error after removing enrolment:", recalcErr);
    }

    return NextResponse.json({
      success: true,
      message: `Student removed from class. Removed ${removedLaterFeesCount} unpaid future fee record(s).`,
      remainingCount: txResult.remainingCount,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to remove enrolment: " + (error?.message || "Unknown error") },
      { status: 500 }
    );
  }
}

