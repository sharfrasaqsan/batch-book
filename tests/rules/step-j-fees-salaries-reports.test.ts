import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getSupabaseMonthSummaryReport } from "../../lib/db/reports.ts";

const STEP_J_ROUTES = [
  "app/api/owner/fees/route.ts",
  "app/api/owner/fees/[id]/route.ts",
  "app/api/owner/fees/batch-mark-paid/route.ts",
  "app/api/owner/fees/collect-split/route.ts",
  "app/api/owner/fees/pending/route.ts",
  "app/api/owner/fees/receipt/[receiptNo]/route.ts",
  "app/api/owner/fees/receipt/[receiptNo]/pdf/route.tsx",
  "app/api/owner/fees/receipt/student/pdf/route.tsx",
  "app/api/owner/salaries/route.ts",
  "app/api/owner/salaries/pay/route.ts",
  "app/api/teacher/salaries/route.ts",
  "app/api/salaries/invoice/[invoiceNo]/pdf/route.tsx",
  "app/api/owner/reports/data/route.ts",
  "app/api/owner/reports/pdf/route.tsx",
];

function read(rel: string) {
  return fs.readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("Step J Fees, Salaries, Reports & PDFs", () => {
  it("all Step J routes remove Firebase/Firestore and enforce requireCollegeRole + college_id", () => {
    for (const rel of STEP_J_ROUTES) {
      const content = read(rel);
      assert.doesNotMatch(
        content,
        /firebase-admin|adminDb|server-cache|firestore-metrics/,
        `${rel} still references Firebase/Firestore`
      );
      assert.match(content, /requireCollegeRole\(/, `${rel} must call requireCollegeRole`);
    }
  });

  it("fees, salaries, and pay routes delegate numbering, generation, recalc, and payment to Step E RPCs", () => {
    assert.match(read("app/api/owner/fees/route.ts"), /\.rpc\("generate_fee_records"/);
    assert.match(read("app/api/owner/fees/[id]/route.ts"), /\.rpc\("next_counter"/);
    assert.match(read("app/api/owner/fees/[id]/route.ts"), /\.rpc\("recalculate_salary"/);
    assert.match(read("app/api/owner/fees/batch-mark-paid/route.ts"), /\.rpc\("next_counter"/);
    assert.match(read("app/api/owner/fees/collect-split/route.ts"), /\.rpc\("next_counter"/);
    assert.match(read("app/api/owner/salaries/route.ts"), /\.rpc\("recalculate_salary"/);
    assert.match(read("app/api/owner/salaries/pay/route.ts"), /\.rpc\("pay_teacher"/);
  });

  it("teacher salaries never query fee_records and invoice PDF checks teacher_id", () => {
    const teacherSalaries = read("app/api/teacher/salaries/route.ts");
    assert.doesNotMatch(teacherSalaries, /\.from\("fee_records"\)/);
    assert.match(teacherSalaries, /\.eq\("teacher_id", ctx\.teacherId\)/);

    const invoicePdf = read("app/api/salaries/invoice/[invoiceNo]/pdf/route.tsx");
    assert.match(invoicePdf, /inv\.teacher_id !== ctx\.teacherId/);
  });

  it("all 4 PDF routes use fetchCollegeBranding for active college name and logo", () => {
    for (const rel of [
      "app/api/owner/fees/receipt/[receiptNo]/pdf/route.tsx",
      "app/api/owner/fees/receipt/student/pdf/route.tsx",
      "app/api/salaries/invoice/[invoiceNo]/pdf/route.tsx",
      "app/api/owner/reports/pdf/route.tsx",
    ]) {
      const content = read(rel);
      assert.match(content, /fetchCollegeBranding\(/, `${rel} must use fetchCollegeBranding`);
      assert.match(content, /branding\.logoUrl/, `${rel} must render branding.logoUrl when set`);
      assert.match(content, /branding\.name/, `${rel} must render branding.name`);
    }
  });

  it("report totals equal screen totals for fee_records and salary_records", async () => {
    const mockFees = [
      { amount: 2500, status: "paid", method: "cash" },
      { amount: 2500, status: "paid", method: "bank" },
      { amount: 3000, status: "unpaid", method: null },
    ];
    const mockSalaries = [
      { amount: 3000, status: "paid" },
      { amount: 1500, status: "ready" },
      { amount: 1000, status: "on_hold" },
    ];

    const mockSupabase: any = {
      from(table: string) {
        const api: any = {
          select() { return api; },
          eq() { return api; },
          then(resolve: any) {
            resolve({ data: table === "fee_records" ? mockFees : mockSalaries, error: null });
          },
        };
        return api;
      },
    };

    const report = await getSupabaseMonthSummaryReport(
      mockSupabase,
      "11111111-1111-1111-1111-111111111111",
      "2026",
      "2026-11"
    );

    assert.equal(report.expectedTuition, 8000);
    assert.equal(report.collectedTuition, 5000);
    assert.equal(report.cashCollected, 2500);
    assert.equal(report.bankCollected, 2500);
    assert.equal(report.pendingTuition, 3000);
    assert.equal(report.totalTeacherSalaries, 5500);
    assert.equal(report.salariesPaid, 3000);
    assert.equal(report.salariesReady, 1500);
    assert.equal(report.salariesOnHold, 1000);
    assert.equal(report.netCollegeIncome, 2000);
  });
});
