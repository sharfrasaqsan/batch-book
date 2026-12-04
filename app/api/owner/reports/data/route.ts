import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { resolveActiveYearId } from "@/lib/active-year";
import { formatColomboPattern } from "@/lib/dates";
import {
  getStudentPaymentsReport,
  getPendingFeesReport,
  getTeacherSalaryReport,
  getMonthSummaryReport,
} from "@/lib/reports";
import { getServerCache, setServerCache, getSafeApiError } from "@/lib/server-cache";

/**
 * GET /api/owner/reports/data
 * Returns report data for the owner preview screen.
 * Query params:
 * - type: "student-payments" | "pending-fees" | "teacher-salary" | "month-summary" | "all"
 * - month: "YYYY-MM"
 * - yearId: string
 */
export async function GET(request: NextRequest) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = await resolveActiveYearId(searchParams.get("yearId") || cookieYear);
    const currentMonth = formatColomboPattern(new Date(), "yyyy-MM");
    const month = searchParams.get("month") || currentMonth;
    const type = searchParams.get("type") || "month-summary";
    const cacheKey = `owner:reports:${yearId}:${month}:${type}`;
    const cached = getServerCache<Record<string, unknown>>(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }

    let payload: Record<string, unknown>;
    if (type === "student-payments") {
      const data = await getStudentPaymentsReport(yearId, month);
      payload = { type, data };
    } else if (type === "pending-fees") {
      const data = await getPendingFeesReport(yearId, month);
      payload = { type, data };
    } else if (type === "teacher-salary") {
      const data = await getTeacherSalaryReport(yearId, month);
      payload = { type, data };
    } else if (type === "month-summary") {
      const data = await getMonthSummaryReport(yearId, month);
      payload = { type, data };
    } else {
      const [studentPayments, pendingFees, teacherSalary, monthSummary] = await Promise.all([
        getStudentPaymentsReport(yearId, month),
        getPendingFeesReport(yearId, month),
        getTeacherSalaryReport(yearId, month),
        getMonthSummaryReport(yearId, month),
      ]);
      payload = {
        type: "all",
        data: {
          studentPayments,
          pendingFees,
          teacherSalary,
          monthSummary,
        },
      };
    }

    setServerCache(cacheKey, payload, 2 * 60 * 1000);
    return NextResponse.json(payload);
  } catch (error: any) {
    console.error("GET /api/owner/reports/data error:", error);
    const { status, message } = getSafeApiError(error, "Failed to load report data.");
    return NextResponse.json({ error: message }, { status });
  }
}
