import { NextRequest, NextResponse } from "next/server";
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import { AuthError, requireCollegeRole } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveCollegeYearRecord } from "@/lib/active-year";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { getCurrentMonthKey } from "@/lib/dates";
import {
  fetchCollegeBranding,
  getSupabaseMonthSummaryReport,
  getSupabasePendingFeesReport,
  getSupabaseStudentPaymentsReport,
  getSupabaseTeacherSalaryReport,
} from "@/lib/db/reports";
import { formatLKR } from "@/lib/money";
import { checkCollegeFeature } from "@/lib/subscriptions";
import { sharedPdfStyles } from "@/lib/pdf/pdf-styles";
import { LogoPdf } from "@/components/brand/LogoPdf";

function buildReportDoc(
  type: string,
  yearLabel: string,
  month: string,
  reportData: any,
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  let reportTitle = "Monthly Financial Summary";
  let bodyNode: React.ReactNode;

  if (type === "student-payments") {
    reportTitle = "Student Payments Report";
    bodyNode = (
      <View>
        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2.2 }}>Class</Text>
          <Text style={{ flex: 1, textAlign: "center" }}>Paid Count</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Collected</Text>
        </View>
        {reportData.classes.map((c: any, idx: number) => (
          <View
            key={c.classId}
            style={[sharedPdfStyles.tableRow, idx % 2 === 1 ? sharedPdfStyles.tableRowAlt : {}]}
          >
            <Text style={{ flex: 2.2, fontFamily: "Helvetica-Bold" }}>{c.className}</Text>
            <Text style={{ flex: 1, textAlign: "center" }}>{c.paidCount}</Text>
            <Text style={{ flex: 1.2, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
              {formatLKR(c.totalAmount)}
            </Text>
          </View>
        ))}
        <View style={sharedPdfStyles.summaryBox}>
          <Text style={sharedPdfStyles.summaryLabel}>
            Total Collected ({reportData.totalPaidCount} payments)
          </Text>
          <Text style={sharedPdfStyles.summaryValue}>
            {formatLKR(reportData.totalCollected)}
          </Text>
        </View>
      </View>
    );
  } else if (type === "pending-fees") {
    reportTitle = "Pending Fees Report";
    bodyNode = (
      <View>
        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2 }}>Student</Text>
          <Text style={{ flex: 1.4 }}>Guardian Phone</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Pending Amount</Text>
        </View>
        {reportData.students.map((s: any, idx: number) => (
          <View
            key={s.studentId}
            style={[sharedPdfStyles.tableRow, idx % 2 === 1 ? sharedPdfStyles.tableRowAlt : {}]}
          >
            <Text style={{ flex: 2, fontFamily: "Helvetica-Bold" }}>{s.studentName}</Text>
            <Text style={{ flex: 1.4 }}>{s.guardianPhone || "-"}</Text>
            <Text style={{ flex: 1.2, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
              {formatLKR(s.totalPending)}
            </Text>
          </View>
        ))}
        <View style={sharedPdfStyles.summaryBox}>
          <Text style={sharedPdfStyles.summaryLabel}>
            Total Pending ({reportData.totalStudentsPending} students)
          </Text>
          <Text style={sharedPdfStyles.summaryValue}>
            {formatLKR(reportData.totalPendingAmount)}
          </Text>
        </View>
      </View>
    );
  } else if (type === "teacher-salary") {
    reportTitle = "Teacher Salary Report";
    bodyNode = (
      <View>
        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2 }}>Teacher</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Total Salary</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Paid</Text>
        </View>
        {reportData.teachers.map((t: any, idx: number) => (
          <View
            key={t.teacherId}
            style={[sharedPdfStyles.tableRow, idx % 2 === 1 ? sharedPdfStyles.tableRowAlt : {}]}
          >
            <Text style={{ flex: 2, fontFamily: "Helvetica-Bold" }}>{t.teacherName}</Text>
            <Text style={{ flex: 1.2, textAlign: "right" }}>{formatLKR(t.totalAmount)}</Text>
            <Text style={{ flex: 1.2, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
              {formatLKR(t.paidAmount)}
            </Text>
          </View>
        ))}
        <View style={sharedPdfStyles.summaryBox}>
          <Text style={sharedPdfStyles.summaryLabel}>Total Salaries</Text>
          <Text style={sharedPdfStyles.summaryValue}>{formatLKR(reportData.totalSalaries)}</Text>
        </View>
      </View>
    );
  } else {
    const summaryRows: Array<[string, number]> = [
      ["Expected Tuition", reportData.expectedTuition],
      ["Collected Tuition (Cash)", reportData.cashCollected],
      ["Collected Tuition (Bank)", reportData.bankCollected],
      ["Pending Tuition", reportData.pendingTuition],
      ["Total Teacher Salaries", reportData.totalTeacherSalaries],
      ["Salaries Paid", reportData.salariesPaid],
    ];
    bodyNode = (
      <View>
        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2.5 }}>Metric</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Amount</Text>
        </View>
        {summaryRows.map(([label, val], idx) => (
          <View
            key={label}
            style={[sharedPdfStyles.tableRow, idx % 2 === 1 ? sharedPdfStyles.tableRowAlt : {}]}
          >
            <Text style={{ flex: 2.5 }}>{label}</Text>
            <Text style={{ flex: 1.2, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
              {formatLKR(val)}
            </Text>
          </View>
        ))}
        <View style={sharedPdfStyles.summaryBox}>
          <Text style={sharedPdfStyles.summaryLabel}>Net College Income</Text>
          <Text style={sharedPdfStyles.summaryValue}>
            {formatLKR(reportData.netCollegeIncome)}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <Document>
      <Page size="A4" style={sharedPdfStyles.page}>
        <View style={sharedPdfStyles.header}>
          <View style={sharedPdfStyles.headerBrand}>
            {branding.logoUrl ? (
              <Image src={branding.logoUrl} style={sharedPdfStyles.logo} />
            ) : (
              <LogoPdf size={36} />
            )}
            <View>
              <Text style={sharedPdfStyles.brandTitle}>{branding.name}</Text>
              {branding.address && <Text style={sharedPdfStyles.brandSub}>{branding.address}</Text>}
              {branding.phone && <Text style={sharedPdfStyles.brandSub}>{branding.phone}</Text>}
            </View>
          </View>
          <View style={sharedPdfStyles.headerRight}>
            <Text style={sharedPdfStyles.docBadge}>Monthly Report</Text>
            <Text style={sharedPdfStyles.docNumber}>{reportTitle}</Text>
            <Text style={sharedPdfStyles.docMeta}>
              Year: {yearLabel} • {reportData.monthDisplay || month}
            </Text>
          </View>
        </View>
        {bodyNode}
        <View style={sharedPdfStyles.footer}>
          <Text>{branding.name} • Powered by BatchBook</Text>
          <Text>Academic Year {yearLabel}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const featureCheck = await checkCollegeFeature(supabase, ctx.collegeId, "monthlyReports");
    if (!featureCheck.allowed) {
      return NextResponse.json(
        {
          error: `Monthly PDF reports require the ${featureCheck.requiredPlan} or Unlimited plan.`,
          requiredPlan: featureCheck.requiredPlan,
          upgradeUrl: "/owner/more/subscription",
        },
        { status: 403 }
      );
    }
    const { searchParams } = new URL(request.url);

    const requestedYear =
      searchParams.get("yearId") || request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearRec = await resolveCollegeYearRecord(supabase, ctx.collegeId, requestedYear);
    const yearLabel = yearRec?.label || new Date().getFullYear().toString();
    const month = searchParams.get("month") || getCurrentMonthKey();
    const type = searchParams.get("type") || "month-summary";

    const branding = await fetchCollegeBranding(supabase, ctx.collegeId);
    const reportData =
      type === "student-payments"
        ? await getSupabaseStudentPaymentsReport(supabase, ctx.collegeId, yearLabel, month)
        : type === "pending-fees"
        ? await getSupabasePendingFeesReport(supabase, ctx.collegeId, yearLabel, month)
        : type === "teacher-salary"
        ? await getSupabaseTeacherSalaryReport(supabase, ctx.collegeId, yearLabel, month)
        : await getSupabaseMonthSummaryReport(supabase, ctx.collegeId, yearLabel, month);

    const buffer = await renderToBuffer(
      buildReportDoc(type, yearLabel, month, reportData, branding)
    );
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="report-${type}-${month}.pdf"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to generate report PDF." }, { status: 500 });
  }
}
