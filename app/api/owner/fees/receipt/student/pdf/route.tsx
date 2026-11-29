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
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { formatLKR } from "@/lib/money";
import type { CollegeProfile, FeeRecord, Student } from "@/types";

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
    textAlign: "center",
  },
  collegeTitle: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  collegeSubtitle: {
    fontSize: 9,
    color: "#5F6670",
    marginBottom: 2,
  },
  badge: {
    marginTop: 8,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#1F5C4D",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#E4E1DA",
    borderRadius: 4,
    padding: 10,
  },
  metaCol: {
    width: "50%",
    marginBottom: 6,
  },
  metaLabel: {
    fontSize: 8,
    color: "#5F6670",
    textTransform: "uppercase",
    marginBottom: 1,
  },
  metaValue: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
  },
  table: {
    borderWidth: 1,
    borderColor: "#E4E1DA",
    borderRadius: 4,
    marginBottom: 18,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#FAF9F6",
    borderBottomWidth: 1,
    borderBottomColor: "#E4E1DA",
    padding: 8,
  },
  tableRow: {
    flexDirection: "row",
    padding: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#E4E1DA",
  },
  tableFooter: {
    flexDirection: "row",
    backgroundColor: "#FAF9F6",
    padding: 10,
  },
  colDesc: {
    flex: 3,
  },
  colStatus: {
    flex: 1,
    textAlign: "center",
  },
  colAmt: {
    flex: 1.2,
    textAlign: "right",
  },
  bold: {
    fontFamily: "Helvetica-Bold",
  },
  totalText: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: "#1F5C4D",
  },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#FFF8E1",
    borderTopWidth: 1,
    borderTopColor: "#E4E1DA",
  },
  footerNotice: {
    marginTop: 28,
    textAlign: "center",
    fontSize: 8,
    color: "#5F6670",
  },
});

interface StudentReceiptPdfProps {
  collegeData: Partial<CollegeProfile>;
  studentName: string;
  studentGrade: string;
  monthTitle: string;
  formattedDate: string;
  paymentMethods: string;
  receiptRefs: string;
  paidOrPartial: FeeRecord[];
  totalPaid: number;
  totalRemaining: number;
}

function StudentReceiptPdfDocument({
  collegeData,
  studentName,
  studentGrade,
  monthTitle,
  formattedDate,
  paymentMethods,
  receiptRefs,
  paidOrPartial,
  totalPaid,
  totalRemaining,
}: StudentReceiptPdfProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.collegeTitle}>
            {collegeData.name || "Tutorial College"}
          </Text>
          {collegeData.address ? (
            <Text style={styles.collegeSubtitle}>{collegeData.address}</Text>
          ) : null}
          {collegeData.phone || collegeData.email ? (
            <Text style={styles.collegeSubtitle}>
              {[collegeData.phone, collegeData.email].filter(Boolean).join(" • ")}
            </Text>
          ) : null}
          <Text style={styles.badge}>Official Student Payment Receipt</Text>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>Student Name</Text>
            <Text style={styles.metaValue}>{studentName}</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>Date</Text>
            <Text style={styles.metaValue}>{formattedDate}</Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>Grade &amp; Billing Month</Text>
            <Text style={styles.metaValue}>
              {studentGrade} • {monthTitle}
            </Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>Payment Method</Text>
            <Text style={styles.metaValue}>{paymentMethods}</Text>
          </View>
          {receiptRefs ? (
            <View style={{ width: "100%", marginTop: 2 }}>
              <Text style={styles.metaLabel}>Receipt Reference(s)</Text>
              <Text style={styles.metaValue}>{receiptRefs}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.colDesc, styles.bold]}>Class Description</Text>
            <Text style={[styles.colStatus, styles.bold]}>Status</Text>
            <Text style={[styles.colAmt, styles.bold]}>Paid (LKR)</Text>
          </View>

          {paidOrPartial.map((f) => {
            const p =
              f.status === "paid"
                ? f.amount || 0
                : Math.min(f.amount || 0, f.paidAmount || 0);
            const rem = Math.max(0, (f.amount || 0) - p);
            return (
              <View key={f.id} style={styles.tableRow}>
                <View style={styles.colDesc}>
                  <Text style={styles.bold}>{f.className || "Class Fee"}</Text>
                  {rem > 0 ? (
                    <Text style={{ fontSize: 8, color: "#9A5B00", marginTop: 2 }}>
                      Fee: {formatLKR(f.amount)} • Balance remaining: {formatLKR(rem)}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.colStatus}>
                  {f.status === "paid" ? "PAID" : "PARTIAL"}
                </Text>
                <Text style={[styles.colAmt, styles.bold]}>{formatLKR(p)}</Text>
              </View>
            );
          })}

          <View style={styles.tableFooter}>
            <Text style={[styles.colDesc, styles.bold]}>Total Paid ({monthTitle})</Text>
            <Text style={styles.colStatus} />
            <Text style={[styles.colAmt, styles.totalText]}>{formatLKR(totalPaid)}</Text>
          </View>

          {totalRemaining > 0 ? (
            <View style={styles.balanceRow}>
              <Text style={{ fontSize: 9, color: "#A32A2A", fontFamily: "Helvetica-Bold" }}>
                Total Balance Remaining
              </Text>
              <Text style={{ fontSize: 9, color: "#A32A2A", fontFamily: "Helvetica-Bold" }}>
                {formatLKR(totalRemaining)}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.footerNotice}>
          This is a computer-generated official receipt from{" "}
          {collegeData.name || "Tutorial College"}.
        </Text>
      </Page>
    </Document>
  );
}

export async function GET(request: NextRequest) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = searchParams.get("yearId") || cookieYear || "2026";
    const studentId = searchParams.get("studentId") || "";
    const month = searchParams.get("month") || "";

    if (!studentId || !month) {
      return NextResponse.json(
        { error: "studentId and month are required." },
        { status: 400 }
      );
    }

    const [feesSnap, collegeDoc, studentDoc] = await Promise.all([
      adminDb
        .collection("years")
        .doc(yearId)
        .collection("fees")
        .where("studentId", "==", studentId)
        .where("month", "==", month)
        .get(),
      adminDb.collection("settings").doc("college").get(),
      adminDb.collection("students").doc(studentId).get(),
    ]);

    const allFees: FeeRecord[] = [];
    feesSnap.forEach((d) => {
      allFees.push({ id: d.id, ...(d.data() as Omit<FeeRecord, "id">) });
    });

    const paidOrPartial = allFees.filter(
      (f) => f.status === "paid" || (f.paidAmount || 0) > 0
    );

    if (paidOrPartial.length === 0) {
      return NextResponse.json(
        { error: "No payments found for this student in the selected month." },
        { status: 404 }
      );
    }

    const collegeData = (collegeDoc.exists ? collegeDoc.data() : {}) as Partial<CollegeProfile>;
    const studentData = (studentDoc.exists ? studentDoc.data() : {}) as Partial<Student>;

    const studentName =
      studentData.name || paidOrPartial[0].studentName || "Student";
    const studentGrade =
      studentData.gradesByYear?.[yearId] || paidOrPartial[0].grade || "—";

    const [yStr, mStr] = month.split("-");
    const monthTitle = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1).toLocaleDateString(
      "en-US",
      { month: "long", year: "numeric" }
    );

    const totalPaid = paidOrPartial.reduce((acc, f) => {
      const p = f.status === "paid" ? f.amount || 0 : Math.min(f.amount || 0, f.paidAmount || 0);
      return acc + p;
    }, 0);

    const totalRemaining = allFees.reduce((acc, f) => {
      const p = f.status === "paid" ? f.amount || 0 : Math.min(f.amount || 0, f.paidAmount || 0);
      return acc + Math.max(0, (f.amount || 0) - p);
    }, 0);

    const latestPaidAt =
      paidOrPartial
        .map((f) => f.paidAt)
        .filter(Boolean)
        .sort()
        .pop() || new Date().toISOString();

    const formattedDate = new Date(latestPaidAt).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const receiptRefs = paidOrPartial
      .map((f) => f.receiptNo)
      .filter(Boolean)
      .join(", ");

    const paymentMethods = Array.from(
      new Set(paidOrPartial.map((f) => (f.paymentMethod || "cash").toUpperCase()))
    ).join(" / ");

    const buffer = await renderToBuffer(
      React.createElement(StudentReceiptPdfDocument, {
        collegeData,
        studentName,
        studentGrade,
        monthTitle,
        formattedDate,
        paymentMethods,
        receiptRefs,
        paidOrPartial,
        totalPaid,
        totalRemaining,
      }) as React.ReactElement<any>
    );
    const safeName = studentName.replace(/[^a-zA-Z0-9_-]/g, "_");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Receipt_${safeName}_${month}.pdf"`,
      },
    });
  } catch (error: any) {
    console.error("Student receipt PDF error:", error);
    return NextResponse.json(
      { error: "Failed to generate student receipt PDF." },
      { status: 500 }
    );
  }
}
