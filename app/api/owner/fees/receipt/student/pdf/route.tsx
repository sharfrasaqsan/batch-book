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
import { fetchCollegeBranding } from "@/lib/db/reports";
import { formatLKR } from "@/lib/money";
import { dateToMonthKey, monthKeyToDate } from "@/lib/db";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1B1D2A", backgroundColor: "#FFFFFF" },
  header: { borderBottomWidth: 1, borderBottomColor: "#E5E1D8", paddingBottom: 14, marginBottom: 18, alignItems: "center" },
  logo: { width: 40, height: 40, marginBottom: 6, objectFit: "contain" },
  collegeTitle: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#28307A", marginBottom: 3 },
  collegeSubtitle: { fontSize: 9, color: "#5E6070" },
  tableHeader: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#28307A", paddingBottom: 5, marginBottom: 6, fontFamily: "Helvetica-Bold" },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E5E1D8", paddingVertical: 5 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#1B1D2A", fontFamily: "Helvetica-Bold", fontSize: 11 },
});

function buildStudentStatementDoc(
  student: { full_name: string },
  rows: any[],
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  const totalPaid = rows
    .filter((r) => r.status === "paid")
    .reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          {branding.logoUrl && <Image src={branding.logoUrl} style={styles.logo} />}
          <Text style={styles.collegeTitle}>{branding.name}</Text>
          {branding.address && <Text style={styles.collegeSubtitle}>{branding.address}</Text>}
          <Text style={{ marginTop: 6, fontSize: 10, fontFamily: "Helvetica-Bold" }}>
            Student Fee Statement — {student.full_name}
          </Text>
        </View>

        <View style={styles.tableHeader}>
          <Text style={{ flex: 2 }}>Class</Text>
          <Text style={{ flex: 1 }}>Month</Text>
          <Text style={{ flex: 1 }}>Status</Text>
          <Text style={{ flex: 1 }}>Receipt</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
        </View>

        {rows.map((r: any) => (
          <View key={r.id} style={styles.tableRow}>
            <Text style={{ flex: 2 }}>{r.classes?.name || "-"}</Text>
            <Text style={{ flex: 1 }}>{dateToMonthKey(r.month)}</Text>
            <Text style={{ flex: 1 }}>{r.status}</Text>
            <Text style={{ flex: 1 }}>{r.receipt_no || "-"}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{formatLKR(Number(r.amount))}</Text>
          </View>
        ))}

        <View style={styles.totalRow}>
          <Text>Total Paid</Text>
          <Text>{formatLKR(totalPaid)}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get("studentId");
    const monthParam = searchParams.get("month");

    if (!studentId) {
      return NextResponse.json({ error: "studentId is required." }, { status: 400 });
    }

    const [{ data: student }, branding] = await Promise.all([
      supabase
        .from("students")
        .select("id, full_name, guardian_name, guardian_phone")
        .eq("college_id", ctx.collegeId)
        .eq("id", studentId)
        .maybeSingle(),
      fetchCollegeBranding(supabase, ctx.collegeId),
    ]);

    if (!student) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    let feeQuery = supabase
      .from("fee_records")
      .select("id, month, amount, status, receipt_no, classes(name)")
      .eq("college_id", ctx.collegeId)
      .eq("student_id", studentId)
      .order("month", { ascending: false });

    if (monthParam) {
      feeQuery = feeQuery.eq("month", monthKeyToDate(monthParam));
    }

    const { data: fees } = await feeQuery;
    const buffer = await renderToBuffer(buildStudentStatementDoc(student, fees || [], branding));

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="student-statement-${studentId}.pdf"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to generate student fee PDF." }, { status: 500 });
  }
}
