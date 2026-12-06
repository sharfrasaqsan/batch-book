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

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#1C1F23",
    backgroundColor: "#FFFFFF",
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: "#E4E1DA",
    paddingBottom: 14,
    marginBottom: 18,
    alignItems: "center",
  },
  logo: { width: 44, height: 44, marginBottom: 6, objectFit: "contain" },
  title: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    marginBottom: 3,
    color: "#1F5C4D",
  },
  subtitle: { fontSize: 9, color: "#5F6670", marginBottom: 2 },
  badge: {
    marginTop: 6,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#1F5C4D",
    textTransform: "uppercase",
  },
  metaBox: {
    borderWidth: 1,
    borderColor: "#E4E1DA",
    borderRadius: 4,
    padding: 12,
    marginBottom: 18,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#1F5C4D",
    paddingBottom: 6,
    marginBottom: 6,
    fontFamily: "Helvetica-Bold",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#F0EDE6",
    paddingVertical: 6,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#1C1F23",
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
  },
  noteBox: {
    marginTop: 14,
    padding: 8,
    backgroundColor: "#FAF9F6",
    borderRadius: 4,
    fontSize: 9,
    color: "#5F6670",
  },
});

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
      businessName: settings?.business_name || "Tutorial College Manager",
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
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          {data.platform.logoUrl ? (
            <Image src={data.platform.logoUrl} style={styles.logo} />
          ) : (
            <View style={{ marginBottom: 6 }}>
              <LogoPdf size={36} />
            </View>
          )}
          <Text style={styles.title}>{data.platform.businessName}</Text>
          {data.platform.address && <Text style={styles.subtitle}>{data.platform.address}</Text>}
          {(data.platform.phone || data.platform.email) && (
            <Text style={styles.subtitle}>
              {[data.platform.phone, data.platform.email].filter(Boolean).join(" • ")}
            </Text>
          )}
          <Text style={styles.badge}>
            {data.isReversal ? "Subscription Reversal Note" : "Platform Subscription Receipt"}
          </Text>
        </View>

        <View style={styles.metaBox}>
          <View style={styles.metaRow}>
            <Text>Receipt No: {data.receiptNo}</Text>
            <Text>Paid Date: {data.paidOn}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text>College: {data.collegeName}</Text>
            <Text>Method: {data.method.toUpperCase()}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text>Reference: {data.reference || "-"}</Text>
            <Text>Cycle: {data.billingCycle.toUpperCase()}</Text>
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={{ flex: 2 }}>Plan</Text>
          <Text style={{ flex: 2 }}>Period Covered</Text>
          <Text style={{ flex: 1, textAlign: "center" }}>Cycles</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
        </View>

        <View style={styles.tableRow}>
          <Text style={{ flex: 2 }}>{data.planName}</Text>
          <Text style={{ flex: 2 }}>{periodLabel}</Text>
          <Text style={{ flex: 1, textAlign: "center" }}>{data.periodsCovered}</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>{formatLKR(data.amount)}</Text>
        </View>

        <View style={styles.totalRow}>
          <Text>{data.isReversal ? "Total Reversed" : "Total Paid"}</Text>
          <Text>{formatLKR(data.amount)}</Text>
        </View>

        {data.note ? (
          <View style={styles.noteBox}>
            <Text>Note: {data.note}</Text>
          </View>
        ) : null}
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
