import { NextRequest, NextResponse } from "next/server";
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";

export const dynamic = "force-dynamic";

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#1B1D2A",
    backgroundColor: "#FFFFFF",
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: "#E5E1D8",
    paddingBottom: 14,
    marginBottom: 18,
    alignItems: "center",
  },
  title: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    marginBottom: 3,
    color: "#28307A",
  },
  subtitle: { fontSize: 9, color: "#5E6070", marginBottom: 2 },
  badge: {
    marginTop: 6,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#28307A",
    textTransform: "uppercase",
  },
  metaBox: {
    borderWidth: 1,
    borderColor: "#E5E1D8",
    borderRadius: 4,
    padding: 10,
    marginBottom: 16,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#28307A",
    paddingBottom: 5,
    marginBottom: 6,
    fontFamily: "Helvetica-Bold",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E1D8",
    paddingVertical: 5,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#1B1D2A",
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
  },
  footerNote: {
    marginTop: 20,
    fontSize: 8,
    color: "#5E6070",
    textAlign: "center",
  },
});

function buildSampleDoc(type: "receipt" | "invoice" | "report") {
  if (type === "invoice") {
    return (
      <Document>
        <Page size="A4" style={styles.page}>
          <View style={styles.header}>
            <Text style={styles.title}>Royal Tutorial College (Sample)</Text>
            <Text style={styles.subtitle}>142 Galle Road, Colombo 03 • +94 11 234 5678</Text>
            <Text style={styles.badge}>Sample Teacher Salary Invoice</Text>
          </View>
          <View style={styles.metaBox}>
            <View style={styles.metaRow}>
              <Text>Invoice No: INV-2026-0038</Text>
              <Text>Month: 2026-11</Text>
            </View>
            <View style={styles.metaRow}>
              <Text>Teacher: Mr K. Perera</Text>
              <Text>Method: BANK TRANSFER</Text>
            </View>
          </View>
          <View style={styles.tableHeader}>
            <Text style={{ flex: 2 }}>Class</Text>
            <Text style={{ flex: 1, textAlign: "center" }}>Sessions</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>Payout</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={{ flex: 2 }}>Grade 10 Mathematics</Text>
            <Text style={{ flex: 1, textAlign: "center" }}>5 / 8</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>LKR 24,000.00</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Net Paid</Text>
            <Text>LKR 24,000.00</Text>
          </View>
          <Text style={styles.footerNote}>
            Sample PDF generated with demonstration data by Tutorial College Manager.
          </Text>
        </Page>
      </Document>
    );
  }

  if (type === "report") {
    return (
      <Document>
        <Page size="A4" style={styles.page}>
          <View style={styles.header}>
            <Text style={styles.title}>Royal Tutorial College (Sample)</Text>
            <Text style={styles.subtitle}>142 Galle Road, Colombo 03 • +94 11 234 5678</Text>
            <Text style={styles.badge}>Sample Monthly Financial Report — 2026-11</Text>
          </View>
          <View style={styles.tableHeader}>
            <Text style={{ flex: 2 }}>Category</Text>
            <Text style={{ flex: 1, textAlign: "center" }}>Records</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={{ flex: 2 }}>Student Fees Collected (Cash &amp; Bank)</Text>
            <Text style={{ flex: 1, textAlign: "center" }}>96</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>LKR 248,500.00</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={{ flex: 2 }}>Pending Student Fees</Text>
            <Text style={{ flex: 1, textAlign: "center" }}>12</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>LKR 32,000.00</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={{ flex: 2 }}>Teacher Salaries Paid</Text>
            <Text style={{ flex: 1, textAlign: "center" }}>8</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>LKR 112,000.00</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Net College Balance</Text>
            <Text>LKR 136,500.00</Text>
          </View>
          <Text style={styles.footerNote}>
            Sample PDF generated with demonstration data by Tutorial College Manager.
          </Text>
        </Page>
      </Document>
    );
  }

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Royal Tutorial College (Sample)</Text>
          <Text style={styles.subtitle}>142 Galle Road, Colombo 03 • +94 11 234 5678</Text>
          <Text style={styles.badge}>Sample Official Fee Receipt</Text>
        </View>
        <View style={styles.metaBox}>
          <View style={styles.metaRow}>
            <Text>Receipt No: 2026-0142</Text>
            <Text>Date: 2026-12-05</Text>
          </View>
          <View style={styles.metaRow}>
            <Text>Student: Amaya Silva</Text>
            <Text>Method: CASH</Text>
          </View>
        </View>
        <View style={styles.tableHeader}>
          <Text style={{ flex: 2 }}>Class</Text>
          <Text style={{ flex: 1 }}>Month</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={{ flex: 2 }}>Grade 10 Mathematics</Text>
          <Text style={{ flex: 1 }}>2026-12</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>LKR 2,500.00</Text>
        </View>
        <View style={styles.totalRow}>
          <Text>Total Paid</Text>
          <Text>LKR 2,500.00</Text>
        </View>
        <Text style={styles.footerNote}>
          Sample PDF generated with demonstration data by Tutorial College Manager.
        </Text>
      </Page>
    </Document>
  );
}

export async function GET(request: NextRequest) {
  const rawType = new URL(request.url).searchParams.get("type");
  const type: "receipt" | "invoice" | "report" =
    rawType === "invoice" || rawType === "report" ? rawType : "receipt";

  const buffer = await renderToBuffer(buildSampleDoc(type));
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="sample-${type}.pdf"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}

