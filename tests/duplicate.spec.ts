import { expect, test } from "@playwright/test";

// Idea #14: adding the same receipt again shows a warning; the bar below
// replaces it (a yellow button) or skips it (Reject).
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
  });
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
});

test("a receipt uploaded before can be replaced or skipped", async ({ page }) => {
  await page.goto("/scan?sample=1");
  const warn = page.getByTestId("duplicate-warning");
  await expect(warn).toContainText("You already uploaded this receipt on");
  // Only the warning: no extra sentence or buttons of its own.
  await expect(warn.getByRole("button")).toHaveCount(0);
  await expect(warn).not.toContainText("category fixes are kept");
  await expect(page.getByRole("button", { name: "↻ Replace" })).toHaveClass(/bg-warn-fill/);
  await page.getByTestId("review-reject").click();
  await expect(page.getByText("Duplicate skipped. Nothing was saved.")).toBeVisible();

  await page.goto("/scan?sample=1");
  await expect(page.getByTestId("duplicate-warning")).toBeVisible();
  await page.getByRole("button", { name: "↻ Replace" }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await expect(page.getByText("Receipt replaced.")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!).length)).toBe(1);
});

test("the same receipt twice in one upload is flagged", async ({ page }) => {
  await page.evaluate(() => localStorage.clear());
  await page.goto("/scan");
  for (let n = 0; n < 2; n++) {
    await page.getByRole("button", { name: /Use a sample receipt/ }).click();
    await page.getByRole("region", { name: "Choose sample receipts" }).locator("li button").first().click();
    await page.getByRole("button", { name: "Add 1 to check" }).click();
  }
  // One receipt per page: the first copy has no warning, the second has.
  await expect(page.getByTestId("duplicate-warning")).toHaveCount(0);
  await page.locator("#scan-queue").getByRole("button", { name: "Next page" }).last().click();
  await expect(page.getByTestId("duplicate-warning")).toHaveCount(1);
  await expect(page.getByTestId("duplicate-warning")).toContainText("in this upload twice");
});
