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
import { dateToMonthKey } from "@/lib/db";

interface RouteParams {
  params: Promise<{ receiptNo: string }>;
}

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1B1D2A", backgroundColor: "#FFFFFF" },
  header: { borderBottomWidth: 1, borderBottomColor: "#E5E1D8", paddingBottom: 14, marginBottom: 18, alignItems: "center" },
  logo: { width: 42, height: 42, marginBottom: 6, objectFit: "contain" },
  collegeTitle: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 3, color: "#28307A" },
  collegeSubtitle: { fontSize: 9, color: "#5E6070", marginBottom: 2 },
  badge: { marginTop: 6, fontSize: 9, fontFamily: "Helvetica-Bold", color: "#28307A", textTransform: "uppercase" },
  metaBox: { borderWidth: 1, borderColor: "#E5E1D8", borderRadius: 4, padding: 10, marginBottom: 16 },
  metaRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  tableHeader: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#28307A", paddingBottom: 5, marginBottom: 6, fontFamily: "Helvetica-Bold" },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E5E1D8", paddingVertical: 5 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#1B1D2A", fontFamily: "Helvetica-Bold", fontSize: 12 },
});

function buildReceiptDocument(
  receiptNo: string,
  rows: any[],
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  const first: any = rows[0];
  const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          {branding.logoUrl && <Image src={branding.logoUrl} style={styles.logo} />}
          <Text style={styles.collegeTitle}>{branding.name}</Text>
          {branding.address && <Text style={styles.collegeSubtitle}>{branding.address}</Text>}
          {branding.phone && <Text style={styles.collegeSubtitle}>{branding.phone}</Text>}
          <Text style={styles.badge}>Official Fee Receipt</Text>
        </View>

        <View style={styles.metaBox}>
          <View style={styles.metaRow}>
            <Text>Receipt No: {receiptNo}</Text>
            <Text>Date: {first.paid_at ? new Date(first.paid_at).toLocaleDateString() : "-"}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text>Student: {first.students?.full_name || "-"}</Text>
            <Text>Method: {(first.method || "cash").toUpperCase()}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text>Guardian: {first.students?.guardian_name || "-"}</Text>
            <Text>Phone: {first.students?.guardian_phone || "-"}</Text>
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={{ flex: 2 }}>Class</Text>
          <Text style={{ flex: 1 }}>Month</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
        </View>

        {rows.map((r: any) => (
          <View key={r.id} style={styles.tableRow}>
            <Text style={{ flex: 2 }}>{r.classes?.name || "-"}</Text>
            <Text style={{ flex: 1 }}>{dateToMonthKey(r.month)}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{formatLKR(Number(r.amount))}</Text>
          </View>
        ))}

        <View style={styles.totalRow}>
          <Text>Total Paid</Text>
          <Text>{formatLKR(total)}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner"]);
    const supabase = await createServerSupabaseClient();
    const { receiptNo } = await params;

    const [{ data: rows, error }, branding] = await Promise.all([
      supabase
        .from("fee_records")
        .select("id, month, amount, method, paid_at, receipt_no, students(full_name, guardian_name, guardian_phone), classes(name)")
        .eq("college_id", ctx.collegeId)
        .eq("receipt_no", receiptNo),
      fetchCollegeBranding(supabase, ctx.collegeId),
    ]);

    if (error || !rows || rows.length === 0) {
      return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
    }

    const buffer = await renderToBuffer(buildReceiptDocument(receiptNo, rows, branding));
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="receipt-${receiptNo}.pdf"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to generate receipt PDF." }, { status: 500 });
  }
}
