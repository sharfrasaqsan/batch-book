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

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", color: "#1B1D2A", backgroundColor: "#FFFFFF" },
  header: { borderBottomWidth: 1, borderBottomColor: "#E5E1D8", paddingBottom: 12, marginBottom: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { width: 36, height: 36, marginBottom: 4, objectFit: "contain" },
  collegeTitle: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#28307A" },
  subtitle: { fontSize: 8, color: "#5E6070" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: "#E5E1D8" },
  sectionTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", marginBottom: 8, color: "#28307A" },
});

function buildReportDoc(
  type: string,
  yearLabel: string,
  month: string,
  reportData: any,
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  let bodyNode: React.ReactNode;
  if (type === "student-payments") {
    bodyNode = (
      <View>
        <Text style={styles.sectionTitle}>Student Payments — {reportData.monthDisplay}</Text>
        {reportData.classes.map((c: any) => (
          <View key={c.classId} style={styles.row}>
            <Text>{c.className} ({c.paidCount} paid)</Text>
            <Text>{formatLKR(c.totalAmount)}</Text>
          </View>
        ))}
        <View style={[styles.row, { fontFamily: "Helvetica-Bold", marginTop: 8 }]}>
          <Text>Total Collected ({reportData.totalPaidCount})</Text>
          <Text>{formatLKR(reportData.totalCollected)}</Text>
        </View>
      </View>
    );
  } else if (type === "pending-fees") {
    bodyNode = (
      <View>
        <Text style={styles.sectionTitle}>Pending Fees — {reportData.monthDisplay}</Text>
        {reportData.students.map((s: any) => (
          <View key={s.studentId} style={styles.row}>
            <Text>{s.studentName} ({s.guardianPhone})</Text>
            <Text>{formatLKR(s.totalPending)}</Text>
          </View>
        ))}
        <View style={[styles.row, { fontFamily: "Helvetica-Bold", marginTop: 8 }]}>
          <Text>Total Pending ({reportData.totalStudentsPending} students)</Text>
          <Text>{formatLKR(reportData.totalPendingAmount)}</Text>
        </View>
      </View>
    );
  } else if (type === "teacher-salary") {
    bodyNode = (
      <View>
        <Text style={styles.sectionTitle}>Teacher Salary Summary — {reportData.monthDisplay}</Text>
        {reportData.teachers.map((t: any) => (
          <View key={t.teacherId} style={styles.row}>
            <Text>{t.teacherName}</Text>
            <Text>{formatLKR(t.totalAmount)} (Paid: {formatLKR(t.paidAmount)})</Text>
          </View>
        ))}
        <View style={[styles.row, { fontFamily: "Helvetica-Bold", marginTop: 8 }]}>
          <Text>Total Salaries</Text>
          <Text>{formatLKR(reportData.totalSalaries)}</Text>
        </View>
      </View>
    );
  } else {
    bodyNode = (
      <View>
        <Text style={styles.sectionTitle}>Monthly Summary — {reportData.monthDisplay}</Text>
        <View style={styles.row}><Text>Expected Tuition</Text><Text>{formatLKR(reportData.expectedTuition)}</Text></View>
        <View style={styles.row}><Text>Collected Tuition (Cash)</Text><Text>{formatLKR(reportData.cashCollected)}</Text></View>
        <View style={styles.row}><Text>Collected Tuition (Bank)</Text><Text>{formatLKR(reportData.bankCollected)}</Text></View>
        <View style={styles.row}><Text>Pending Tuition</Text><Text>{formatLKR(reportData.pendingTuition)}</Text></View>
        <View style={styles.row}><Text>Total Teacher Salaries</Text><Text>{formatLKR(reportData.totalTeacherSalaries)}</Text></View>
        <View style={styles.row}><Text>Salaries Paid</Text><Text>{formatLKR(reportData.salariesPaid)}</Text></View>
        <View style={[styles.row, { fontFamily: "Helvetica-Bold", marginTop: 8 }]}>
          <Text>Net College Income</Text>
          <Text>{formatLKR(reportData.netCollegeIncome)}</Text>
        </View>
      </View>
    );
  }

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {branding.logoUrl && <Image src={branding.logoUrl} style={styles.logo} />}
            <Text style={styles.collegeTitle}>{branding.name}</Text>
            {branding.address && <Text style={styles.subtitle}>{branding.address}</Text>}
          </View>
          <View style={{ textAlign: "right" }}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>Monthly Report</Text>
            <Text style={styles.subtitle}>Year: {yearLabel} • Month: {month}</Text>
          </View>
        </View>
        {bodyNode}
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
