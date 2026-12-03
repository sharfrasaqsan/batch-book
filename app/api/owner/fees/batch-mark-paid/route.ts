import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { generateReceiptNo } from "@/lib/fees";
import { recordAuditLog } from "@/lib/audit";
import type { FeeRecord } from "@/types";

const BatchMarkPaidSchema = z.object({
  feeIds: z.array(z.string().min(1)).min(1, "At least one fee record must be selected."),
  paymentMethod: z.enum(["cash", "bank"], {
    error: "Payment method must be either 'cash' or 'bank'.",
  }),
  paidAt: z.string().optional(),
});

/**
 * POST /api/owner/fees/batch-mark-paid
 * Marks all selected fee records for a student as paid in one operation:
 * - Generates official sequential receipt numbers (FEE-YYYY-NNNNN)
 * - Updates status, method, paid date, and receipt
 * - Records auditLog entry for each updated fee
 */
export async function POST(request: NextRequest) {
  const { errorResponse, user } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = searchParams.get("yearId") || cookieYear || "2026";

    const body = await request.json();
    const parsed = BatchMarkPaidSchema.safeParse(body);

    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || "Invalid batch payment data.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const { feeIds, paymentMethod, paidAt } = parsed.data;
    const now = new Date().toISOString();
    const paymentTimestamp = paidAt || now;

    const feesCollection = adminDb.collection("years").doc(yearId).collection("fees");
    const feeRefs = feeIds.map((feeId) => feesCollection.doc(feeId));
    const feeDocs = feeRefs.length > 0 ? await adminDb.getAll(...feeRefs) : [];

    const updatedFees: FeeRecord[] = [];
    const unpaidItems: Array<{ ref: FirebaseFirestore.DocumentReference; beforeData: FeeRecord; feeId: string }> = [];

    for (let i = 0; i < feeDocs.length; i++) {
      const doc = feeDocs[i];
      if (!doc.exists) continue;
      const beforeData = doc.data() as FeeRecord;
      if (beforeData.status === "paid") {
        updatedFees.push(beforeData);
      } else {
        unpaidItems.push({ ref: feeRefs[i], beforeData, feeId: feeIds[i] });
      }
    }

    if (unpaidItems.length > 0) {
      // Allocate sequential receipt numbers in ONE transaction instead of N transactions
      const counterRef = adminDb.collection("years").doc(yearId).collection("counters").doc("receipts");
      const startSeq = await adminDb.runTransaction(async (t) => {
        const doc = await t.get(counterRef);
        const lastNum = doc.exists ? doc.data()?.lastNumber || 0 : 0;
        const nextLast = lastNum + unpaidItems.length;
        t.set(counterRef, { lastNumber: nextLast, updatedAt: now }, { merge: true });
        return lastNum + 1;
      });

      const batch = adminDb.batch();
      const auditPromises: Promise<unknown>[] = [];

      unpaidItems.forEach((item, idx) => {
        const receiptNo = generateReceiptNo("FEE", yearId, startSeq + idx);
        const updates: Partial<FeeRecord> & { updatedAt: string } = {
          status: "paid",
          paymentMethod,
          paidAt: paymentTimestamp,
          receiptNo,
          updatedAt: now,
        };
        batch.update(item.ref, updates);
        updatedFees.push({ ...item.beforeData, ...updates });

        auditPromises.push(
          recordAuditLog({
            who: user?.email || "owner",
            role: "owner",
            action: "batchMarkPaid",
            entity: "fee",
            entityId: item.feeId,
            before: { status: "unpaid" },
            after: { status: "paid", receiptNo, paymentMethod },
            yearId,
            metadata: {
              studentId: item.beforeData.studentId,
              classId: item.beforeData.classId,
              month: item.beforeData.month,
            },
          })
        );
      });

      await Promise.all([batch.commit(), ...auditPromises]);
    }

    return NextResponse.json({
      success: true,
      updatedCount: updatedFees.length,
      fees: updatedFees,
      message: `Marked ${updatedFees.length} fee(s) as paid successfully.`,
    });
  } catch (error: any) {
    console.error("POST /api/owner/fees/batch-mark-paid error:", error);
    return NextResponse.json(
      { error: "Failed to mark fees paid: " + (error?.message || "Unknown error") },
      { status: 500 }
    );
  }
}
