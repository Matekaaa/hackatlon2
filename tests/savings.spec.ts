import { expect, test, type Page } from "@playwright/test";

// Savings report (PRD F5). The server runs on the small test table from
// tests/fixtures/arfigyelo-e2e.xlsx (file date 2026-12-01), no GEMINI_API_KEY,
// so the sample receipt is matched by text only.
//
// Hand calculation for the sample receipt (Tesco), from the fixture rows:
//   Only MIZO TEJFOL 20% 330G (paid 649) is listed by a chain other than
//   Tesco: the fixture has EAN 5998200462344 at Spar from 449. The other
//   matched lines are listed at Tesco only, and TS TEJ is an unsure match.
//   So the best alternative is Spar: 649 - 449 = 200 Ft, on 1 of 3 priced lines.
//   Yearly, one receipt: 200 x 52 = 10,400 Ft.
// Since F5b the sample's other lines are priced as equivalent products too (same
// category, unit price times quantity): Spar, 4 of 4 lines, 2,536 Ft instead of
// 3,804 Ft... see the "How this was priced" list; saving 1,268 Ft, yearly 65,900 Ft.

function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
  });
});

test("the sample receipt names one best retailer for the whole basket", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/scan?sample=1");
  // The savings check is shown once the receipt is added, not while reviewing.
  await expect(page.getByTestId("match-status")).toContainText("data from 2026-12-01");
  await expect(page.getByTestId("savings")).toHaveCount(0);
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByTestId("savings-big")).toContainText("Spar");
  await expect(page.getByTestId("savings-big")).toContainText(/1[\s\u00a0\u202f]?268/);
  await expect(page.getByTestId("savings-basis")).toHaveCount(0);
  // The sample is 3 years old: compared at today's prices, and not counted
  // in the yearly figure (over 90 days older than the price data).
  await expect(page.getByTestId("savings-big")).toContainText("At today’s prices");
  await expect(page.getByTestId("savings-stale")).toContainText("your receipt is from");
  await expect(page.getByTestId("savings-yearly")).toHaveCount(0);
  await expect(page.getByTestId("savings")).toContainText("Árfigyelő, GVH, data from 2026-12-01");
  // One answer for the basket: no per-item reasons, no swap toggle; one coverage line.
  await expect(page.getByTestId("savings-items")).toContainText("Items you can save on at Spar");
  await expect(page.getByTestId("savings-item")).toHaveCount(4);
  await page.getByTestId("savings-how").locator("summary").click();
  await expect(page.getByTestId("savings-how")).toContainText("Equivalent product: Riska UHT tej 2,8% 1 l");
  await expect(page.getByTestId("savings-how")).not.toContainText("Web price");
  await expect(page.getByTestId("savings-line")).toHaveCount(0);
  await expect(page.getByTestId("savings-swaps")).toHaveCount(0);
  await expect(page.getByTestId("savings-coverage")).toHaveText(/^Checked \d+ of \d+ lines against Árfigyelő$/);
  expect(errors).toEqual([]);
});

test("an added receipt fills the ledger and keeps its report after a reload", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/scan?sample=1");
  // Added straight away, before the lookup and savings check finish.
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await expect(page.getByTestId("savings-big")).toContainText(/1[\s\u00a0\u202f]?268/);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0].savings?.state)).toBe("ok");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0]);
  expect(saved.savings.best.saving).toBe(1268);
  expect(saved.savings.best.chain).toBe("Spar");
  // 3 years older than the price data: shown on its card, not in "Overpaid".
  expect(saved.priceCheck ?? null).toBeNull();

  await page.goto("/receipts");
  await expect(page.getByText("Per year")).toBeVisible();

  await page.goto(`/receipts/${encodeURIComponent(saved.id)}`);
  await page.reload();
  await expect(page.getByTestId("savings-big")).toContainText(/1[\s\u00a0\u202f]?268/);
  expect(errors).toEqual([]);
});

test("a receipt with nothing in Árfigyelő is a calm empty state and not counted as checked", async ({ page, request }) => {
  const receipt = {
    store: "CBA Kisbolt", date: "2026-12-04", currency: "HUF", total: 1380, linesSum: 1380,
    sumMatches: true, source: "mock",
    lines: [
      { rawName: "XQZW VBNM", productName: "", quantity: 1, unitPrice: 690, lineTotal: 690, category: "groceries", guaranteeEnds: null },
      { rawName: "QPLK ZZTOP", productName: "", quantity: 1, unitPrice: 690, lineTotal: 690, category: "groceries", guaranteeEnds: null },
    ],
  };
  const matched = await (await request.post("/api/match", { data: receipt })).json();
  const res = await (await request.post("/api/savings", { data: matched })).json();
  expect(res.savings.state).toBe("nothing");
  expect(res.priceCheck).toBeNull();

  const id = "CBA Kisbolt|2026-12-04|1380";
  await page.goto("/");
  await page.evaluate(
    ([r, rid]) =>
      localStorage.setItem("receipts", JSON.stringify([{ ...(r as object), id: rid, savedAt: "2026-12-04T10:00:00Z" }])),
    [matched, id],
  );
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  await expect(page.getByTestId("savings-empty")).toContainText("No other retailer lists the products");
  await page.goto("/receipts");
  const overpaid = page.locator("p", { hasText: /^Overpaid$/ }).locator("xpath=..");
  await expect(overpaid).toContainText("Not checked yet");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0]);
  expect(stored.priceCheck ?? null).toBeNull();
});

test("receipts saved before F3 and F5 still open", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await expect(page.getByTestId("savings-big")).toBeVisible();
  const id = await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    delete r[0].match;
    delete r[0].savings;
    delete r[0].priceCheck;
    for (const l of r[0].lines) delete l.match;
    localStorage.setItem("receipts", JSON.stringify(r));
    return r[0].id as string;
  });
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  await expect(page.locator("#receipt-items [data-testid=item-link]").first()).toBeVisible();
  await expect(page.getByTestId("savings")).toHaveCount(0);
  await page.goto("/receipts");
  await expect(page.getByText("Not checked yet")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the panel is in Hungarian when the language is Hungarian", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: /Magyar/ }).click();
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Blokk hozzáadása/ }).click();
  await expect(page.getByTestId("savings")).toContainText("Megtakarítás-ellenőrzés");
  await expect(page.getByTestId("savings-big")).toContainText("ennyivel lenne olcsóbb");
  await expect(page.getByTestId("savings-big")).toContainText(/1[\s\u00a0\u202f]?268/);
});

test("a line with no Árfigyelő match can be priced from a web price, labelled as such", async ({ page, request }) => {
  expect(await (await request.post("/api/web-prices", { data: { lines: [] } })).json()).toEqual({ enabled: false, prices: [] });
  const receipt = {
    store: "CBA Kisbolt", date: "2026-12-04", currency: "HUF", total: 1000, linesSum: 1000,
    sumMatches: true, source: "mock",
    lines: [{ rawName: "XQZW VBNM", productName: "Kecsketej 1l", quantity: 1, unitPrice: 1000, lineTotal: 1000, category: "groceries", guaranteeEnds: null }],
  };
  const matched = await (await request.post("/api/match", { data: receipt })).json();
  const withWeb = {
    ...matched,
    webPrices: [{
      index: 0, rawName: "XQZW VBNM", chain: "Kifli.hu", name: "Kecsketej 1 l", price: 700, unit: "l", packQty: 1,
      unitPrice: 700, url: "https://www.kifli.hu/termek/kecsketej", fetchedAt: new Date().toISOString(),
    }],
  };
  const res = await (await request.post("/api/savings", { data: withWeb })).json();
  expect(res.savings.state).toBe("ok");
  const id = "CBA Kisbolt|2026-12-04|1000";
  await page.goto("/");
  await page.evaluate(
    ([r, rid]) =>
      localStorage.setItem("receipts", JSON.stringify([{ ...(r as object), id: rid, savedAt: "2026-12-04T10:00:00Z" }])),
    [{ ...withWeb, ...res }, id],
  );
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  await expect(page.getByTestId("savings-big")).toContainText("Kifli.hu");
  await expect(page.getByTestId("savings-big")).toContainText("300");
  await page.getByTestId("savings-how").locator("summary").click();
  await expect(page.getByTestId("savings-how")).toContainText("Web price, not Árfigyelő");
  await expect(page.getByTestId("savings-how")).toContainText("kifli.hu");
});

test("a receipt with no grocery lines shows no savings card", async ({ page, request }) => {
  const receipt = {
    store: "MOVTECH", date: "2026-12-04", currency: "HUF", total: 25000, linesSum: 25000,
    sumMatches: true, source: "mock",
    lines: [{ rawName: "USB KABEL", productName: "USB cable", quantity: 1, unitPrice: 25000, lineTotal: 25000, category: "electronics", guaranteeEnds: null }],
  };
  const matched = await (await request.post("/api/match", { data: receipt })).json();
  const res = await (await request.post("/api/savings", { data: matched })).json();
  expect(res.savings.state).toBe("noMatches");
  const id = "MOVTECH|2026-12-04|25000";
  await page.goto("/");
  await page.evaluate(
    ([r, rid]) =>
      localStorage.setItem("receipts", JSON.stringify([{ ...(r as object), id: rid, savedAt: "2026-12-04T10:00:00Z" }])),
    [{ ...matched, ...res }, id],
  );
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  await expect(page.getByText("MOVTECH").first()).toBeVisible();
  await expect(page.getByTestId("savings")).toHaveCount(0);
  await expect(page.getByTestId("savings-status")).toHaveCount(0);
  await expect(page.getByText("Árfigyelő")).toHaveCount(0);
});
