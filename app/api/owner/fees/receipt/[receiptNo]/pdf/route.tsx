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
import { sharedPdfStyles } from "@/lib/pdf/pdf-styles";
import { LogoPdf } from "@/components/brand/LogoPdf";

interface RouteParams {
  params: Promise<{ receiptNo: string }>;
}

function buildReceiptDocument(
  receiptNo: string,
  rows: any[],
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  const first: any = rows[0];
  const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const paidDate = first.paid_at ? new Date(first.paid_at).toLocaleDateString("en-CA") : "-";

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
            <Text style={sharedPdfStyles.docBadge}>Official Fee Receipt</Text>
            <Text style={sharedPdfStyles.docNumber}>{receiptNo}</Text>
            <Text style={sharedPdfStyles.docMeta}>Date: {paidDate}</Text>
          </View>
        </View>

        <View style={sharedPdfStyles.metaCard}>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Student</Text>
            <Text style={sharedPdfStyles.metaValue}>{first.students?.full_name || "-"}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Payment Method</Text>
            <Text style={sharedPdfStyles.metaValue}>{(first.method || "cash").toUpperCase()}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Guardian</Text>
            <Text style={sharedPdfStyles.metaValue}>{first.students?.guardian_name || "-"}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Guardian Phone</Text>
            <Text style={sharedPdfStyles.metaValue}>{first.students?.guardian_phone || "-"}</Text>
          </View>
        </View>

        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2.2 }}>Class</Text>
          <Text style={{ flex: 1 }}>Month</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Amount</Text>
        </View>

        {rows.map((r: any, idx: number) => (
          <View
            key={r.id}
            style={[sharedPdfStyles.tableRow, idx % 2 === 1 ? sharedPdfStyles.tableRowAlt : {}]}
          >
            <Text style={{ flex: 2.2, fontFamily: "Helvetica-Bold" }}>
              {r.classes?.name || "-"}
            </Text>
            <Text style={{ flex: 1 }}>{dateToMonthKey(r.month)}</Text>
            <Text style={{ flex: 1.2, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
              {formatLKR(Number(r.amount))}
            </Text>
          </View>
        ))}

        <View style={sharedPdfStyles.summaryBox}>
          <Text style={sharedPdfStyles.summaryLabel}>Total Paid</Text>
          <Text style={sharedPdfStyles.summaryValue}>{formatLKR(total)}</Text>
        </View>

        <View style={sharedPdfStyles.footer}>
          <Text>{branding.name} • Powered by BatchBook</Text>
          <Text>Official Computer-Generated Receipt</Text>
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
