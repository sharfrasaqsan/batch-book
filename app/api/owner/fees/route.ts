import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { resolveActiveYearId } from "@/lib/active-year";
import {
  MonthKeyRegex,
  calculateFeeSummary,
  filterFees,
} from "@/lib/fees";
import { formatColomboPattern } from "@/lib/dates";
import { generateAllClassesFeesForMonth } from "@/lib/fee-sync";
import { getServerCache, setServerCache, getSafeApiError } from "@/lib/server-cache";
import { withFirestoreMetrics } from "@/lib/firestore-metrics";
import type { FeeRecord } from "@/types";

/**
 * GET /api/owner/fees
 * Lists student fee records for the selected year and month:
 * - Automatically syncs/generates missing fee records for active classes & enrolled students
 * - Preserves any existing fee amounts (e.g. mid-month joiner reductions) and payment receipts
 * - Returns monthly financial summary and filtered fee list
 */
export const GET = withFirestoreMetrics("GET /api/owner/fees", async (request: NextRequest) => {
  const { errorResponse, user } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = await resolveActiveYearId(searchParams.get("yearId") || cookieYear);

    // Default month: Colombo current YYYY-MM
    const currentColombo = formatColomboPattern(new Date(), "yyyy-MM");
    const month = searchParams.get("month") || currentColombo;

    if (!MonthKeyRegex.test(month)) {
      return NextResponse.json(
        { error: "Invalid month format. Expected YYYY-MM." },
        { status: 400 }
      );
    }

    const classFilter = searchParams.get("classId") || "all";
    const gradeFilter = searchParams.get("grade") || "all";
    const statusFilter = (searchParams.get("status") || "all") as "all" | "unpaid" | "paid";
    const search = searchParams.get("search") || "";
    const summaryOnly = searchParams.get("summaryOnly") === "true";
    const forceSync = searchParams.get("sync") === "true";

    const feesCollection = adminDb
      .collection("years")
      .doc(yearId)
      .collection("fees");

    // Fast path for past-month summary pills: skip class & enrolment reads/sync
    if (summaryOnly) {
      const existingFeesSnap = await feesCollection.where("month", "==", month).get();
      const summaryFees: FeeRecord[] = existingFeesSnap.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          yearId: data.yearId || yearId,
          classId: data.classId || "",
          studentId: data.studentId || "",
          month: data.month || month,
          amount: data.amount ?? 0,
          paidAmount: data.paidAmount ?? 0,
          teacherShare: data.teacherShare ?? 0,
          status: data.status || "unpaid",
        };
      });
      return NextResponse.json({
        summary: calculateFeeSummary(summaryFees),
        month,
        yearId,
      });
    }

    // 1. On explicit ?sync=true, generate missing fee records first
    if (forceSync) {
      await generateAllClassesFeesForMonth(yearId, month);
    }

    // 2. Fetch active classes metadata (cached 5m) and ONLY this month's fee records
    const classesMetaKey = `owner:fees_classes_meta:${yearId}`;
    let cachedClassesMeta = getServerCache<{
      classes: Array<{ id: string; name: string; grade: string; subject: string }>;
      grades: string[];
    }>(classesMetaKey);

    const existingFeesSnap = await feesCollection.where("month", "==", month).get();

    if (!cachedClassesMeta) {
      const classesSnap = await adminDb
        .collection("years")
        .doc(yearId)
        .collection("classes")
        .where("active", "!=", false)
        .get();
      const metaList: Array<{ id: string; name: string; grade: string; subject: string }> = [];
      const gradesSet = new Set<string>();
      classesSnap.docs.forEach((classDoc) => {
        const classData = classDoc.data();
        metaList.push({
          id: classDoc.id,
          name: classData.name || `${classData.grade} ${classData.subject}`,
          grade: classData.grade,
          subject: classData.subject,
        });
        if (classData.grade) gradesSet.add(classData.grade);
      });
      cachedClassesMeta = {
        classes: metaList.sort((a, b) => a.name.localeCompare(b.name)),
        grades: Array.from(gradesSet).sort(),
      };
      setServerCache(classesMetaKey, cachedClassesMeta, 5 * 60 * 1000);
    }

    const classMetadataList = cachedClassesMeta.classes;
    const distinctGrades = new Set<string>(cachedClassesMeta.grades);

    // Build monthly fee records in memory
    const allMonthlyFees: FeeRecord[] = existingFeesSnap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        yearId: data.yearId || yearId,
        classId: data.classId || "",
        studentId: data.studentId || "",
        studentName: data.studentName || "",
        month: data.month || month,
        amount: data.amount ?? 0,
        paidAmount: data.paidAmount ?? 0,
        teacherShare: data.teacherShare ?? 0,
        status: data.status || "unpaid",
        paymentHistory: data.paymentHistory,
        paidAt: data.paidAt || data.paidDate || undefined,
        paymentMethod: data.paymentMethod || data.method || undefined,
        receiptNo: data.receiptNo,
        note: data.note || data.notes || undefined,
        className: data.className,
        grade: data.grade,
        subject: data.subject,
        teacherId: data.teacherId,
        teacherName: data.teacherName,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });

    // 4. Calculate month financial summary
    const summary = calculateFeeSummary(allMonthlyFees);

    // 5. Apply filters for presentation
    const filteredFees = filterFees(allMonthlyFees, {
      classId: classFilter,
      grade: gradeFilter,
      status: statusFilter,
      search,
    });

    // Sort by student name ascending
    filteredFees.sort((a, b) => (a.studentName || "").localeCompare(b.studentName || ""));

    // 6. Pagination support
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(0, parseInt(searchParams.get("limit") || "0", 10));
    const totalCount = filteredFees.length;

    let paginatedFees = filteredFees;
    if (limit > 0) {
      const startIndex = (page - 1) * limit;
      paginatedFees = filteredFees.slice(startIndex, startIndex + limit);
    }

    return NextResponse.json({
      fees: paginatedFees,
      totalCount,
      page: limit > 0 ? page : 1,
      totalPages: limit > 0 ? Math.ceil(totalCount / limit) : 1,
      summary,
      month,
      yearId,
      classes: classMetadataList.sort((a, b) => a.name.localeCompare(b.name)),
      grades: Array.from(distinctGrades).sort(),
    });
  } catch (error: any) {
    console.error("GET /api/owner/fees error:", error);
    const { status, message } = getSafeApiError(error, "Failed to load fee collections.");
    return NextResponse.json({ error: message }, { status });
  }
});
