import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { getNextReceiptNo } from "@/lib/fees";
import { recordAuditLog } from "@/lib/audit";
import { invalidateServerCachePrefix } from "@/lib/server-cache";
import type { FeeRecord } from "@/types";

const CollectSplitSchema = z.object({
  items: z
    .array(
      z.object({
        feeId: z.string().min(1),
        amount: z.number().positive("Amount must be greater than 0"),
      })
    )
    .min(1, "At least one class fee must be selected."),
  paymentMethod: z.enum(["cash", "bank"], {
    error: "Payment method must be either 'cash' or 'bank'.",
  }),
  paidAt: z.string().optional(),
});

/**
 * POST /api/owner/fees/collect-split
 * Records full or partial payments across one or more selected fee records.
 * - If paidAmount >= fee.amount, marks status="paid" and issues receiptNo.
 * - If paidAmount < fee.amount, keeps status="unpaid" with updated paidAmount & paymentHistory.
 */
export async function POST(request: NextRequest) {
  const { errorResponse, user } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = searchParams.get("yearId") || cookieYear || "2026";

    const body = await request.json();
    const parsed = CollectSplitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment split payload." },
        { status: 400 }
      );
    }

    const { items, paymentMethod, paidAt } = parsed.data;
    const now = new Date().toISOString();
    const paymentTimestamp = paidAt || now;
    const feesCollection = adminDb.collection("years").doc(yearId).collection("fees");

    const updatedFees: FeeRecord[] = [];

    for (const item of items) {
      const feeDocRef = feesCollection.doc(item.feeId);
      const doc = await feeDocRef.get();
      if (!doc.exists) continue;

      const beforeData = doc.data() as FeeRecord;
      if (beforeData.status === "paid") {
        updatedFees.push(beforeData);
        continue;
      }

      const prevPaid = Math.max(0, beforeData.paidAmount || 0);
      const remaining = Math.max(0, (beforeData.amount || 0) - prevPaid);
      if (remaining <= 0) continue;

      const payNow = Math.min(remaining, Math.round(item.amount));
      if (payNow <= 0) continue;

      const newPaidAmount = prevPaid + payNow;
      const isNowFullyPaid = newPaidAmount >= (beforeData.amount || 0);
      const receiptNo = isNowFullyPaid
        ? beforeData.receiptNo || (await getNextReceiptNo(yearId))
        : beforeData.receiptNo;

      const history = Array.isArray(beforeData.paymentHistory)
        ? [...beforeData.paymentHistory]
        : [];
      history.push({
        amount: payNow,
        method: paymentMethod,
        paidAt: paymentTimestamp,
        ...(receiptNo ? { receiptNo } : {}),
      });

      const updates: Partial<FeeRecord> & { updatedAt: string } = {
        paidAmount: isNowFullyPaid ? beforeData.amount : newPaidAmount,
        status: isNowFullyPaid ? "paid" : "unpaid",
        paymentMethod,
        paidAt: paymentTimestamp,
        paymentHistory: history,
        ...(receiptNo ? { receiptNo } : {}),
        updatedAt: now,
      };

      await feeDocRef.update(updates);
      const afterData = { ...beforeData, ...updates };
      updatedFees.push(afterData);

      await recordAuditLog({
        who: user?.email || "owner",
        role: "owner",
        action: isNowFullyPaid ? "markFeePaid" : "collectPartialFee",
        entity: "fee",
        entityId: item.feeId,
        before: { status: beforeData.status, paidAmount: prevPaid },
        after: {
          status: afterData.status,
          paidAmount: afterData.paidAmount,
          payNow,
          paymentMethod,
          ...(receiptNo ? { receiptNo } : {}),
        },
        yearId,
        metadata: {
          studentId: beforeData.studentId,
          classId: beforeData.classId,
          month: beforeData.month,
        },
      });
    }

    invalidateServerCachePrefix("owner:reports");

    return NextResponse.json({
      success: true,
      updatedCount: updatedFees.length,
      fees: updatedFees,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to record payment: " + (error?.message || "Unknown error") },
      { status: 500 }
    );
  }
}
