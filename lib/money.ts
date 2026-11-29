/**
 * Money utilities for Sri Lanka (LKR)
 * Formatting rules:
 * - Currency prefix "LKR "
 * - Thousands separator with commas
 * - No decimals unless fraction is non-zero
 * - Tabular numbers friendly
 */

export function formatLKR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return "LKR 0";
  }

  const isWhole = Math.round(amount) === amount;
  const formatted = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);

  return `LKR ${formatted}`;
}

export function parseLKR(value: string): number {
  if (!value) return 0;
  const cleaned = value.replace(/[^0-9.-]+/g, "");
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

export function calculateClassSalaryTotal(teacherSharePerStudent: number, studentCount: number): number {
  return teacherSharePerStudent * studentCount;
}

/**
 * Proportionally splits a total payment amount across the given fee items
 * based on each item's remaining balance, ensuring the sum equals
 * min(totalPayment, sumOfRemaining) without rounding drift.
 */
export function splitPaymentProportionally(
  items: Array<{ id: string; remaining: number }>,
  totalPayment: number
): Record<string, number> {
  const result: Record<string, number> = {};
  const eligible = items.filter((i) => i.remaining > 0);
  if (eligible.length === 0 || totalPayment <= 0) {
    for (const i of items) result[i.id] = 0;
    return result;
  }

  const totalRemaining = eligible.reduce((acc, i) => acc + i.remaining, 0);
  const targetTotal = Math.min(Math.round(totalPayment), totalRemaining);

  let allocated = 0;
  for (const item of eligible) {
    const exact = (item.remaining / totalRemaining) * targetTotal;
    const floored = Math.min(item.remaining, Math.floor(exact));
    result[item.id] = floored;
    allocated += floored;
  }

  let leftover = targetTotal - allocated;
  for (const item of eligible) {
    if (leftover <= 0) break;
    const headroom = item.remaining - (result[item.id] || 0);
    if (headroom > 0) {
      const add = Math.min(headroom, leftover);
      result[item.id] += add;
      leftover -= add;
    }
  }

  return result;
}
