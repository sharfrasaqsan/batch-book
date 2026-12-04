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
  params: Promise<{ invoiceNo: string }>;
}

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", color: "#1C1F23", backgroundColor: "#FFFFFF" },
  header: { borderBottomWidth: 1, borderBottomColor: "#E4E1DA", paddingBottom: 12, marginBottom: 16, flexDirection: "row", justifyContent: "space-between" },
  logo: { width: 38, height: 38, marginBottom: 4, objectFit: "contain" },
  collegeTitle: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#1F5C4D", marginBottom: 2 },
  collegeSubtitle: { fontSize: 8, color: "#5F6670" },
  tableHeader: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#1F5C4D", paddingBottom: 5, marginBottom: 6, fontFamily: "Helvetica-Bold" },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#F0EDE6", paddingVertical: 5 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#1C1F23", fontFamily: "Helvetica-Bold", fontSize: 11 },
});

function buildInvoiceDoc(
  inv: any,
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  const lines = (inv.invoice_lines || []) as any[];
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {branding.logoUrl && <Image src={branding.logoUrl} style={styles.logo} />}
            <Text style={styles.collegeTitle}>{branding.name}</Text>
            {branding.address && <Text style={styles.collegeSubtitle}>{branding.address}</Text>}
            {branding.phone && <Text style={styles.collegeSubtitle}>{branding.phone}</Text>}
          </View>
          <View style={{ textAlign: "right" }}>
            <Text style={{ fontSize: 14, fontFamily: "Helvetica-Bold" }}>SALARY INVOICE</Text>
            <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", color: "#1F5C4D" }}>
              {inv.invoice_no}
            </Text>
            <Text style={styles.collegeSubtitle}>Month: {dateToMonthKey(inv.month)}</Text>
            <Text style={styles.collegeSubtitle}>Deposit: {inv.deposit_date}</Text>
          </View>
        </View>

        <View style={{ marginBottom: 14 }}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10 }}>
            Teacher: {inv.teachers?.full_name || "-"}
          </Text>
          <Text style={styles.collegeSubtitle}>
            Payment Method: {String(inv.method).toUpperCase()}
          </Text>
        </View>

        <View style={styles.tableHeader}>
          <Text style={{ flex: 2 }}>Class</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Students</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Sessions</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
        </View>

        {lines.map((l) => (
          <View key={l.id} style={styles.tableRow}>
            <Text style={{ flex: 2 }}>{l.classes?.name || "-"}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{l.student_count}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>
              {l.sessions_held}/{l.sessions_required}
            </Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{formatLKR(Number(l.amount))}</Text>
          </View>
        ))}

        <View style={styles.totalRow}>
          <Text>Total Paid</Text>
          <Text>{formatLKR(Number(inv.total))}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const ctx = await requireCollegeRole(["owner", "teacher"]);
    const supabase = await createServerSupabaseClient();
    const { invoiceNo } = await params;

    const [{ data: inv, error }, branding] = await Promise.all([
      supabase
        .from("invoices")
        .select(
          "id, invoice_no, teacher_id, month, total, deposit_date, method, teachers(full_name, email), invoice_lines(id, student_count, sessions_held, sessions_required, amount, classes(name))"
        )
        .eq("college_id", ctx.collegeId)
        .eq("invoice_no", invoiceNo)
        .maybeSingle(),
      fetchCollegeBranding(supabase, ctx.collegeId),
    ]);

    if (error || !inv) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }

    if (ctx.role !== "owner" && inv.teacher_id !== ctx.teacherId) {
      return NextResponse.json({ error: "Forbidden: you can only view your own invoices." }, { status: 403 });
    }

    const buffer = await renderToBuffer(buildInvoiceDoc(inv, branding));
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="invoice-${invoiceNo}.pdf"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to generate invoice PDF." }, { status: 500 });
  }
}
