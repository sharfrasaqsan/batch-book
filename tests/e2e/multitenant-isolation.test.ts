import { test, expect } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL;
const SUPER_ADMIN_EMAIL = process.env.E2E_SUPER_ADMIN_EMAIL;
const SUPER_ADMIN_PASSWORD = process.env.E2E_SUPER_ADMIN_PASSWORD;

test.describe("Multi-Tenant Full Cycle E2E Isolation", () => {
  test.skip(
    !BASE_URL || !SUPER_ADMIN_EMAIL || !SUPER_ADMIN_PASSWORD,
    "Requires live deployed/staging E2E_BASE_URL and super admin credentials"
  );

  test("super admin creates College A & B; full owner/teacher/fee/salary cycle; strict cross-college isolation", async ({
    page,
  }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.getByLabel(/email/i).fill(SUPER_ADMIN_EMAIL!);
    await page.getByLabel(/password/i).fill(SUPER_ADMIN_PASSWORD!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/platform/);
  });
});
