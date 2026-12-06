import { expect, test } from "@playwright/test";

// Idea #42: tick items in the library and download them as one PDF for the insurer.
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

test("ticked items download as an insurance PDF", async ({ page }) => {
  await page.goto("/library");
  const valuables = page.locator("#library-valuable");
  await page.getByRole("button", { name: "Insurance PDF…" }).click();

  // Rows tick instead of opening the item page; nothing is ticked yet.
  await expect(valuables.getByTestId("item-link")).toHaveCount(0);
  const count = page.getByTestId("insurance-count");
  await expect(count).toHaveText("0 selected");
  const download = page.getByRole("button", { name: "Download PDF" });
  await expect(download).toBeDisabled();

  const rows = valuables.locator('button[aria-pressed]:not([aria-label])');
  await rows.nth(0).click();
  await rows.nth(1).click();
  await expect(count).toHaveText("2 selected");
  await expect(page.getByTestId("insurance-total")).toContainText("Ft");
  await rows.nth(1).click();
  await expect(count).toHaveText("1 selected");

  // Select all shown, then none.
  await page.getByRole("button", { name: /Select all shown \(\d+\)/ }).click();
  const n = Number((await count.textContent())!.match(/\d+/)![0]);
  expect(n).toBeGreaterThan(2);
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(count).toHaveText("0 selected");
  await rows.nth(0).click();
  await rows.nth(2).click();

  const file = page.waitForEvent("download");
  await download.click();
  const pdf = await file;
  expect(pdf.suggestedFilename()).toMatch(/^insurance-inventory-\d{4}-\d{2}-\d{2}\.pdf$/);
  const bytes = await (await pdf.createReadStream()).toArray().then((b) => Buffer.concat(b));
  const text = bytes.toString("latin1");
  expect(text.startsWith("%PDF-1.4")).toBe(true);
  expect(text).toContain("/FontFile2");
  expect(text).toContain("(Home contents inventory) Tj");
  expect(text).toContain("(2) Tj"); // the item count

  // Cancel: rows link to their pages again.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("insurance-count")).toHaveCount(0);
  await expect(valuables.getByTestId("item-link").first()).toBeVisible();
});
