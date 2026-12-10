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
  params: Promise<{ invoiceNo: string }>;
}

function buildInvoiceDoc(
  inv: any,
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  const lines = (inv.invoice_lines || []) as any[];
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
            <Text style={sharedPdfStyles.docBadge}>Salary Invoice</Text>
            <Text style={sharedPdfStyles.docNumber}>{inv.invoice_no}</Text>
            <Text style={sharedPdfStyles.docMeta}>Month: {dateToMonthKey(inv.month)}</Text>
          </View>
        </View>

        <View style={sharedPdfStyles.metaCard}>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Teacher</Text>
            <Text style={sharedPdfStyles.metaValue}>{inv.teachers?.full_name || "-"}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Teacher Email</Text>
            <Text style={sharedPdfStyles.metaValue}>{inv.teachers?.email || "-"}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Deposit Date</Text>
            <Text style={sharedPdfStyles.metaValue}>{inv.deposit_date}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Payment Method</Text>
            <Text style={sharedPdfStyles.metaValue}>{String(inv.method).toUpperCase()}</Text>
          </View>
        </View>

        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2.2 }}>Class</Text>
          <Text style={{ flex: 0.9, textAlign: "right" }}>Students</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Sessions</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Amount</Text>
        </View>

        {lines.map((l, idx) => (
          <View
            key={l.id}
            style={[sharedPdfStyles.tableRow, idx % 2 === 1 ? sharedPdfStyles.tableRowAlt : {}]}
          >
            <Text style={{ flex: 2.2, fontFamily: "Helvetica-Bold" }}>
              {l.classes?.name || "-"}
            </Text>
            <Text style={{ flex: 0.9, textAlign: "right" }}>{l.student_count}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>
              {l.sessions_held}/{l.sessions_required}
            </Text>
            <Text style={{ flex: 1.2, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
              {formatLKR(Number(l.amount))}
            </Text>
          </View>
        ))}

        <View style={sharedPdfStyles.summaryBox}>
          <Text style={sharedPdfStyles.summaryLabel}>Total Paid</Text>
          <Text style={sharedPdfStyles.summaryValue}>{formatLKR(Number(inv.total))}</Text>
        </View>

        <View style={sharedPdfStyles.footer}>
          <Text>{branding.name} • Powered by BatchBook</Text>
          <Text>Official Teacher Salary Invoice</Text>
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
