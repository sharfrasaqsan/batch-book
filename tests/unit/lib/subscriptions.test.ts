import { describe, it, expect } from "vitest";
import {
  addCyclesToAnchor,
  computePeriodTo,
  computePaymentPeriod,
  computeCollegeAccessState,
  type BillingCycle,
} from "../../../lib/subscriptions";

describe("Step S Subscription Period Math & Access State", () => {
  const periodTable: Array<{
    label: string;
    anchor: string;
    cycle: BillingCycle;
    cycles: number;
    expectedAnchorPlus: string;
    expectedPeriodTo: string;
  }> = [
    {
      label: "month start Jan 1 -> Jan 31 (1 month)",
      anchor: "2026-01-01",
      cycle: "monthly",
      cycles: 1,
      expectedAnchorPlus: "2026-02-01",
      expectedPeriodTo: "2026-01-31",
    },
    {
      label: "month start Jan 1 -> Feb 28 (2 months, no drift)",
      anchor: "2026-01-01",
      cycle: "monthly",
      cycles: 2,
      expectedAnchorPlus: "2026-03-01",
      expectedPeriodTo: "2026-02-28",
    },
    {
      label: "month-end Jan 31 -> Feb 28 (1 month)",
      anchor: "2026-01-31",
      cycle: "monthly",
      cycles: 1,
      expectedAnchorPlus: "2026-02-28",
      expectedPeriodTo: "2026-02-27",
    },
    {
      label: "month-end Jan 31 -> Mar 31 (2 months, anchor prevents drift)",
      anchor: "2026-01-31",
      cycle: "monthly",
      cycles: 2,
      expectedAnchorPlus: "2026-03-31",
      expectedPeriodTo: "2026-03-30",
    },
    {
      label: "leap year Jan 31 -> Feb 29 (2024)",
      anchor: "2024-01-31",
      cycle: "monthly",
      cycles: 1,
      expectedAnchorPlus: "2024-02-29",
      expectedPeriodTo: "2024-02-28",
    },
    {
      label: "leap year Feb 29 -> Feb 28 next year (yearly)",
      anchor: "2024-02-29",
      cycle: "yearly",
      cycles: 1,
      expectedAnchorPlus: "2025-02-28",
      expectedPeriodTo: "2025-02-27",
    },
    {
      label: "yearly standard 2026-03-15 -> 2027-03-14",
      anchor: "2026-03-15",
      cycle: "yearly",
      cycles: 1,
      expectedAnchorPlus: "2027-03-15",
      expectedPeriodTo: "2027-03-14",
    },
  ];

  for (const row of periodTable) {
    it(`period math: ${row.label}`, () => {
      expect(addCyclesToAnchor(row.anchor, row.cycle, row.cycles)).toBe(row.expectedAnchorPlus);
      expect(computePeriodTo(row.anchor, row.cycle, row.cycles)).toBe(row.expectedPeriodTo);
    });
  }

  it("payment recording: trial to paid sets anchor to payment date", () => {
    const res = computePaymentPeriod({
      currentAnchorDate: null,
      currentPaidThrough: null,
      billingCycle: "monthly",
      paidOn: "2026-04-10",
      today: "2026-04-10",
      periodsCovered: 1,
    });
    expect(res).toEqual({
      anchorDate: "2026-04-10",
      periodFrom: "2026-04-10",
      periodTo: "2026-05-09",
      currentPeriodStart: "2026-04-10",
      paidThrough: "2026-05-09",
      isLifetime: false,
    });
  });

  it("payment recording: active renewal extends from paidThrough using original anchor", () => {
    const res = computePaymentPeriod({
      currentAnchorDate: "2026-01-31",
      currentPaidThrough: "2026-02-27",
      billingCycle: "monthly",
      paidOn: "2026-02-25",
      today: "2026-02-25",
      periodsCovered: 1,
    });
    expect(res.anchorDate).toBe("2026-01-31");
    expect(res.periodFrom).toBe("2026-02-28");
    expect(res.paidThrough).toBe("2026-03-30");
  });

  it("payment recording: expired subscription moves anchor to payment date", () => {
    const res = computePaymentPeriod({
      currentAnchorDate: "2026-01-01",
      currentPaidThrough: "2026-01-31",
      billingCycle: "monthly",
      paidOn: "2026-05-15",
      today: "2026-05-15",
      periodsCovered: 2,
    });
    expect(res.anchorDate).toBe("2026-05-15");
    expect(res.periodFrom).toBe("2026-05-15");
    expect(res.paidThrough).toBe("2026-07-14");
  });

  it("access state transitions: trial -> grace -> locked -> active -> suspended -> complimentary", () => {
    const nowTrial = new Date("2026-12-10T10:00:00Z");
    expect(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: false,
        trialEndsOn: "2026-12-14",
        paidThrough: null,
        graceDays: 7,
        now: nowTrial,
      }).state
    ).toBe("trial");

    const nowGrace = new Date("2026-12-18T10:00:00Z");
    expect(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: false,
        trialEndsOn: "2026-12-14",
        paidThrough: null,
        graceDays: 7,
        now: nowGrace,
      }).state
    ).toBe("grace");

    const nowLocked = new Date("2026-12-22T10:00:00Z");
    expect(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: false,
        trialEndsOn: "2026-12-14",
        paidThrough: null,
        graceDays: 7,
        now: nowLocked,
      }).state
    ).toBe("locked");

    // Suspended always wins even when complimentary or paid
    expect(
      computeCollegeAccessState({
        collegeStatus: "suspended",
        timezone: "Asia/Colombo",
        isComplimentary: true,
        trialEndsOn: null,
        paidThrough: "2027-12-31",
        graceDays: 7,
        now: nowLocked,
      }).state
    ).toBe("suspended");

    // Complimentary never expires
    expect(
      computeCollegeAccessState({
        collegeStatus: "active",
        timezone: "Asia/Colombo",
        isComplimentary: true,
        trialEndsOn: null,
        paidThrough: null,
        graceDays: 7,
        now: nowLocked,
      }).state
    ).toBe("complimentary");
  });
});
