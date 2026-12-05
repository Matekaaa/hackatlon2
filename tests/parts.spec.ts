import { expect, test } from "@playwright/test";

// One receipt from several files: all of them go to the reader in one request
// and come back as a single receipt to check.
test("several files can be read as one receipt", async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  const sent: number[] = [];
  await page.route("**/api/receipt", (r) => {
    const body = r.request().postDataBuffer()!.toString("latin1");
    sent.push((body.match(/name="file"/g) ?? []).length);
    return r.fulfill({
      json: {
        store: "Long Shop",
        date: "2026-12-01",
        currency: "HUF",
        total: 3000,
        lines: [
          { rawName: "A", productName: "A", productNameHu: "A", quantity: 1, unitPrice: 1000, lineTotal: 1000, category: "groceries", guaranteeEnds: null },
          { rawName: "B", productName: "B", productNameHu: "B", quantity: 1, unitPrice: 2000, lineTotal: 2000, category: "groceries", guaranteeEnds: null },
        ],
        linesSum: 3000,
        sumMatches: true,
        source: "gemini",
        model: "fake",
      },
    });
  });
  await page.goto("/scan");
  await page.getByTestId("scan-parts").locator("input").setInputFiles([
    { name: "top.png", mimeType: "image/png", buffer: Buffer.from("x") },
    { name: "bottom.png", mimeType: "image/png", buffer: Buffer.from("y") },
  ]);
  const queue = page.locator("#scan-queue");
  await expect(queue.getByText("To check · 1")).toBeVisible();
  await expect(queue).toContainText("top.png, bottom.png");
  await expect(queue).toContainText("Long Shop");
  expect(sent).toEqual([2]);
});
