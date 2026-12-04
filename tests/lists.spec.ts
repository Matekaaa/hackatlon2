import { expect, test, type Page } from "@playwright/test";

// Scan the sample receipt (mock answer, no key) and add it.
async function addSample(page: Page) {
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByText("Receipt added")).toBeVisible();
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("receipts")!)[0].id as string,
  );
}

test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("a receipt page never links to itself", async ({ page }) => {
  const id = await addSample(page);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const list = page.locator("#receipt-items");
  const rows = list.locator("button[aria-expanded]");
  await expect(rows.first()).toBeVisible();
  for (let i = 0; i < (await rows.count()); i++) await rows.nth(i).click();
  await expect(list.getByRole("button", { name: /Delete item/ }).first()).toBeVisible();

  const here = new URL(page.url()).pathname;
  const hrefs = await page
    .locator("main a[href]")
    .evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
  expect(hrefs).not.toContain(here);
});

test("page size and page typed into the address bar are clamped", async ({ page }) => {
  await addSample(page);
  // 12 lines × 40 = 480 items.
  await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    r[0].lines = Array.from({ length: 40 }, () => r[0].lines).flat();
    localStorage.setItem("receipts", JSON.stringify(r));
  });

  await page.goto("/library?per=999999&page=99999");
  // An unknown size falls back to the default (25, left out of the URL);
  // the page is clamped to the last one (480 / 25 → 20).
  await expect(page).toHaveURL(/[?&]page=20(&|$)/);
  await expect(page).not.toHaveURL(/per=/);
  await expect(page.getByText("476–480 of 480")).toBeVisible();

  await page.getByLabel("Per page").selectOption("50");
  await expect(page).toHaveURL(/[?&]per=50(&|$)/);
  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByText("1–50 of 480")).toBeVisible();

  await page.goto("/library?page=abc&per=-5");
  await expect(page).not.toHaveURL(/page=|per=/);
  await expect(page.getByText("1–25 of 480")).toBeVisible();
});

test("receipts ledger lists, badges and deletes a receipt", async ({ page }) => {
  await page.goto("/receipts");
  await expect(page.getByText("No receipts yet")).toBeVisible();

  await addSample(page);
  await page.goto("/receipts");
  const row = page.locator("#receipt-ledger li").first();
  await expect(row).toContainText("Tesco");
  await expect(row).toContainText("Mock");
  await expect(row).toContainText(/🛡 \d+ warranties/);
  await expect(page.getByText(/December 2026 · 1 receipt ·/)).toBeVisible();

  await row.getByRole("button", { name: "Receipt actions" }).click();
  await row.getByRole("button", { name: /Delete receipt/ }).click();
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No receipts yet")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("receipts"))).toBe("[]");
});
