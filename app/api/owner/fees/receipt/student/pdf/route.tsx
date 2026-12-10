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
import { sharedPdfStyles } from "@/lib/pdf/pdf-styles";
import { LogoPdf } from "@/components/brand/LogoPdf";

function buildStudentStatementDoc(
  student: { full_name: string; guardian_name?: string | null; guardian_phone?: string | null },
  rows: any[],
  branding: Awaited<ReturnType<typeof fetchCollegeBranding>>
) {
  const totalPaid = rows
    .filter((r) => r.status === "paid")
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalUnpaid = rows
    .filter((r) => r.status !== "paid")
    .reduce((s, r) => s + Number(r.amount || 0), 0);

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
            <Text style={sharedPdfStyles.docBadge}>Fee Statement</Text>
            <Text style={sharedPdfStyles.docNumber}>{student.full_name}</Text>
            <Text style={sharedPdfStyles.docMeta}>{rows.length} record(s)</Text>
          </View>
        </View>

        <View style={sharedPdfStyles.metaCard}>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Student</Text>
            <Text style={sharedPdfStyles.metaValue}>{student.full_name}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Guardian</Text>
            <Text style={sharedPdfStyles.metaValue}>
              {[student.guardian_name, student.guardian_phone].filter(Boolean).join(" • ") || "-"}
            </Text>
          </View>
        </View>

        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2 }}>Class</Text>
          <Text style={{ flex: 1 }}>Month</Text>
          <Text style={{ flex: 0.9 }}>Status</Text>
          <Text style={{ flex: 1.1 }}>Receipt</Text>
          <Text style={{ flex: 1.1, textAlign: "right" }}>Amount</Text>
        </View>

        {rows.map((r: any, idx: number) => (
          <View
            key={r.id}
            style={[sharedPdfStyles.tableRow, idx % 2 === 1 ? sharedPdfStyles.tableRowAlt : {}]}
          >
            <Text style={{ flex: 2, fontFamily: "Helvetica-Bold" }}>
              {r.classes?.name || "-"}
            </Text>
            <Text style={{ flex: 1 }}>{dateToMonthKey(r.month)}</Text>
            <Text style={{ flex: 0.9, textTransform: "uppercase" }}>{r.status}</Text>
            <Text style={{ flex: 1.1 }}>{r.receipt_no || "-"}</Text>
            <Text style={{ flex: 1.1, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
              {formatLKR(Number(r.amount))}
            </Text>
          </View>
        ))}

        <View style={sharedPdfStyles.summaryBox}>
          <Text style={sharedPdfStyles.summaryLabel}>
            Total Paid{totalUnpaid > 0 ? ` (Pending: ${formatLKR(totalUnpaid)})` : ""}
          </Text>
          <Text style={sharedPdfStyles.summaryValue}>{formatLKR(totalPaid)}</Text>
        </View>

        <View style={sharedPdfStyles.footer}>
          <Text>{branding.name} • Powered by BatchBook</Text>
          <Text>Student Fee Statement</Text>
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
