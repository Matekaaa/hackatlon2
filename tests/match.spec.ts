import { expect, test } from "@playwright/test";

// Árfigyelő matching (PRD F3). The server runs on the small test table from
// tests/fixtures/arfigyelo-e2e.xlsx (see playwright.config.ts).

test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
  });
});

test("without a key every grocery line of the sample gets a fuzzy match", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/scan?sample=1&rper=40"); // all lines on one page
  const status = page.getByTestId("match-status");
  await expect(status).toContainText("data from 2026-12-01");
  await expect(status).not.toContainText("GEMINI_API_KEY");
  // 4 groceries and the dog food; the tech, fashion and warranty lines are not matched.
  // The unsure milk (TS TEJ) names no product; "Choose a product" opens its
  // 3 candidates (F4).
  await expect(page.getByTestId("match-line")).toHaveCount(5);
  await expect(page.getByText("Not in the government price table").first()).toBeVisible();
  await expect(page.getByTestId("match-picker")).toHaveCount(0);
  await page.getByTestId("match-choose").first().click();
  await expect(page.getByTestId("match-picker")).toHaveCount(1);
  await expect(page.getByTestId("match-candidate")).toHaveCount(3);
  await expect(page.getByText(/Árfigyelő: MIZO TEJFÖL 20% 330 g/)).toBeVisible();
  // The match is kept when the receipt is added.
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0]);
  expect(saved.match.method).toBe("fuzzy");
  expect(saved.lines.filter((l: { match?: unknown }) => l.match).length).toBe(5);
  expect(errors).toEqual([]);
});

test("a low-confidence match shows as unsure", async ({ request }) => {
  const res = await request.post("/api/match", {
    data: {
      store: "Tesco",
      date: "2026-12-04",
      currency: "HUF",
      total: 500,
      linesSum: 500,
      sumMatches: true,
      source: "mock",
      lines: [
        { rawName: "TEJF", productName: "", quantity: 1, unitPrice: 500, lineTotal: 500, category: "groceries", guaranteeEnds: null },
      ],
    },
  });
  expect(res.ok()).toBe(true);
  const body = await res.json();
  expect(body.lines[0].match.confidence).toBeLessThan(0.7);
});

test("the API rejects junk and never invents a product", async ({ request }) => {
  expect((await request.post("/api/match", { data: { nope: 1 } })).status()).toBe(400);
  const res = await request.post("/api/match", {
    data: {
      store: "CBA Kisbolt", date: "2026-12-04", currency: "HUF", total: 100, linesSum: 100,
      sumMatches: true, source: "mock",
      lines: [{ rawName: "XQZW VBNM", productName: "", quantity: 1, unitPrice: 100, lineTotal: 100, category: "groceries", guaranteeEnds: null }],
    },
  });
  const body = await res.json();
  expect(body.lines[0].match.ean).toBeNull();
  expect(body.lines[0].match.storeTracked).toBe(false);
});

test("receipts saved before matching existed still open", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/scan?sample=1");
  await expect(page.getByTestId("match-line").first()).toBeVisible();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  const id = await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    delete r[0].match;
    for (const l of r[0].lines) delete l.match;
    localStorage.setItem("receipts", JSON.stringify(r));
    return r[0].id as string;
  });
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const rows = page.locator("#receipt-items [data-testid=item-link]");
  await expect(rows.first()).toBeVisible();
  await rows.first().click();
  await expect(page).toHaveURL(/\/categories\/[^/]+\/.+/);
  await page.goto("/library");
  await expect(page.locator("body")).toBeVisible();
  expect(errors).toEqual([]);
});

test("F4: one tap confirms an unsure match and keeps it when added", async ({ page }) => {
  await page.goto("/scan?sample=1&rper=40");
  // No picker until "Choose a product" is tapped.
  await expect(page.getByTestId("match-picker")).toHaveCount(0);
  await page.getByTestId("match-choose").first().click();
  await page.getByTestId("match-candidate").first().click();
  await expect(page.getByTestId("match-picker")).toHaveCount(0);
  await expect(page.getByText("✓ Confirmed by you")).toBeVisible();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  const milk = await page.evaluate(
    () => JSON.parse(localStorage.getItem("receipts")!)[0].lines.find((l: { rawName: string }) => l.rawName === "TS TEJ 2,8% 1L").match,
  );
  expect(milk.confirmed).toBe(true);
  expect(milk.confidence).toBe(1);
});
