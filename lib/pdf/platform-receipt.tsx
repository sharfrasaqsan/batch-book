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
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatLKR } from "@/lib/money";
import { LogoPdf } from "@/components/brand/LogoPdf";
import { pdfColors, sharedPdfStyles } from "@/lib/pdf/pdf-styles";

export interface PlatformReceiptData {
  receiptNo: string;
  collegeId: string;
  collegeName: string;
  planName: string;
  billingCycle: string;
  amount: number;
  method: string;
  reference: string;
  paidOn: string;
  periodsCovered: number;
  periodFrom: string | null;
  periodTo: string | null;
  isReversal: boolean;
  note: string;
  platform: {
    businessName: string;
    address: string;
    phone: string;
    email: string;
    logoUrl: string | null;
  };
}

export async function fetchPlatformReceiptData(
  adminClient: SupabaseClient,
  receiptNo: string
): Promise<PlatformReceiptData | null> {
  const { data: payment, error } = await adminClient
    .from("subscription_payments")
    .select(
      "id, college_id, subscription_id, amount, method, billing_cycle, reference, paid_on, periods_covered, period_from, period_to, receipt_no, is_reversal, note"
    )
    .eq("receipt_no", receiptNo)
    .maybeSingle();

  if (error || !payment) {
    return null;
  }

  const [{ data: college }, { data: sub }, { data: settings }] = await Promise.all([
    adminClient.from("colleges").select("id, name").eq("id", payment.college_id).maybeSingle(),
    adminClient
      .from("subscriptions")
      .select("plan_id, billing_cycle, plans(name)")
      .eq("id", payment.subscription_id)
      .maybeSingle(),
    adminClient
      .from("platform_settings")
      .select("business_name, address, phone, email, logo_path")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  let logoUrl: string | null = null;
  if (settings?.logo_path) {
    const { data: signed } = await adminClient.storage
      .from("platform-assets")
      .createSignedUrl(settings.logo_path, 3600);
    logoUrl = signed?.signedUrl ?? null;
  }

  return {
    receiptNo: payment.receipt_no,
    collegeId: payment.college_id,
    collegeName: college?.name || "College",
    planName: (sub as any)?.plans?.name || "Subscription Plan",
    billingCycle: payment.billing_cycle || sub?.billing_cycle || "monthly",
    amount: Number(payment.amount),
    method: payment.method,
    reference: payment.reference || "",
    paidOn: payment.paid_on,
    periodsCovered: Number(payment.periods_covered),
    periodFrom: payment.period_from,
    periodTo: payment.period_to,
    isReversal: Boolean(payment.is_reversal),
    note: payment.note || "",
    platform: {
      businessName: settings?.business_name || "BatchBook",
      address: settings?.address || "",
      phone: settings?.phone || "",
      email: settings?.email || "",
      logoUrl,
    },
  };
}

export async function renderPlatformReceiptPdf(data: PlatformReceiptData): Promise<Buffer> {
  const isOneTime = data.billingCycle === "one_time";
  const periodLabel = isOneTime
    ? data.periodTo
      ? `One-time payment (Valid until ${data.periodTo})`
      : "One-time payment (Lifetime access)"
    : data.periodFrom && data.periodTo
    ? `${data.periodFrom} to ${data.periodTo}`
    : "-";

  const doc = (
    <Document>
      <Page size="A4" style={sharedPdfStyles.page}>
        <View style={sharedPdfStyles.header}>
          <View style={sharedPdfStyles.headerBrand}>
            {data.platform.logoUrl ? (
              <Image src={data.platform.logoUrl} style={sharedPdfStyles.logo} />
            ) : (
              <LogoPdf size={36} />
            )}
            <View>
              <Text style={sharedPdfStyles.brandTitle}>{data.platform.businessName}</Text>
              {data.platform.address && (
                <Text style={sharedPdfStyles.brandSub}>{data.platform.address}</Text>
              )}
              {(data.platform.phone || data.platform.email) && (
                <Text style={sharedPdfStyles.brandSub}>
                  {[data.platform.phone, data.platform.email].filter(Boolean).join(" • ")}
                </Text>
              )}
            </View>
          </View>
          <View style={sharedPdfStyles.headerRight}>
            <Text
              style={[
                sharedPdfStyles.docBadge,
                data.isReversal ? sharedPdfStyles.docBadgeDanger : {},
              ]}
            >
              {data.isReversal ? "Reversal Note" : "Subscription Receipt"}
            </Text>
            <Text style={sharedPdfStyles.docNumber}>{data.receiptNo}</Text>
            <Text style={sharedPdfStyles.docMeta}>Paid: {data.paidOn}</Text>
          </View>
        </View>

        <View style={sharedPdfStyles.metaCard}>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Billed College</Text>
            <Text style={sharedPdfStyles.metaValue}>{data.collegeName}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Payment Method</Text>
            <Text style={sharedPdfStyles.metaValue}>{data.method.toUpperCase()}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Reference</Text>
            <Text style={sharedPdfStyles.metaValue}>{data.reference || "-"}</Text>
          </View>
          <View style={sharedPdfStyles.metaCell}>
            <Text style={sharedPdfStyles.metaLabel}>Billing Cycle</Text>
            <Text style={sharedPdfStyles.metaValue}>
              {isOneTime ? "ONE-TIME" : data.billingCycle.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={sharedPdfStyles.tableHeader}>
          <Text style={{ flex: 2 }}>Plan</Text>
          <Text style={{ flex: 2.2 }}>Period Covered</Text>
          <Text style={{ flex: 0.8, textAlign: "center" }}>Cycles</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Amount</Text>
        </View>

        <View style={sharedPdfStyles.tableRow}>
          <Text style={{ flex: 2, fontFamily: "Helvetica-Bold" }}>{data.planName}</Text>
          <Text style={{ flex: 2.2 }}>{periodLabel}</Text>
          <Text style={{ flex: 0.8, textAlign: "center" }}>{data.periodsCovered}</Text>
          <Text style={{ flex: 1.2, textAlign: "right", fontFamily: "Helvetica-Bold" }}>
            {formatLKR(data.amount)}
          </Text>
        </View>

        <View
          style={[
            sharedPdfStyles.summaryBox,
            data.isReversal
              ? { backgroundColor: pdfColors.dangerBg, borderColor: pdfColors.danger }
              : {},
          ]}
        >
          <Text
            style={[
              sharedPdfStyles.summaryLabel,
              data.isReversal ? { color: pdfColors.danger } : {},
            ]}
          >
            {data.isReversal ? "Total Reversed" : "Total Paid"}
          </Text>
          <Text
            style={[
              sharedPdfStyles.summaryValue,
              data.isReversal ? { color: pdfColors.danger } : {},
            ]}
          >
            {formatLKR(data.amount)}
          </Text>
        </View>

        {data.note ? (
          <View style={sharedPdfStyles.noteBox}>
            <Text>Note: {data.note}</Text>
          </View>
        ) : null}

        <View style={sharedPdfStyles.footer}>
          <Text>Issued by {data.platform.businessName}</Text>
          <Text>Official Computer-Generated Receipt</Text>
        </View>
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
