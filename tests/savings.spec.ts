import { expect, test, type Page } from "@playwright/test";

// Savings report (PRD F5). The server runs on the small test table from
// tests/fixtures/arfigyelo-e2e.xlsx (file date 2026-12-01), no GEMINI_API_KEY,
// so the sample receipt is matched by text only.
//
// Hand calculation for the sample receipt (Tesco), from the fixture rows:
//   MIZO TEJFOL 20% 330G: paid 649. The fixture lists EAN 5998200462344
//   (MIZO TEJFÖL 20% 330 g) at Tesco from 448 and at Spar from 449, so the
//   cheapest is Tesco 448 and the saving is 649 - 448 = 201 Ft.
//   TS VERNARANCS and BARNA KENYER are listed at one chain only (not compared),
//   TS TEJ is an unsure match (not counted), the dog food is not in the table.
//   So: overpaid 201 Ft, on 1 of 5 grocery lines, 649 Ft paid on it.
//   Yearly, one receipt: 201 x 52 = 10,452 -> about 10,500 Ft.
//   Swaps on lines with no same-product saving: orange 500 (399 /kg vs 899) +
//   bread 300 = 800 Ft, so with swaps 201 + 800 = 1,001 Ft.


function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("the sample receipt shows the overpaid figure, yearly figure, coverage and a reason per line", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/scan?sample=1");
  await expect(page.getByTestId("savings-big")).toContainText(/201/);
  await expect(page.getByTestId("savings-big")).toContainText("You overpaid");
  await expect(page.getByTestId("savings-yearly")).toContainText(/10[\s  ]?500/);
  await expect(page.getByTestId("savings-yearly")).toContainText("once a week");
  await expect(page.getByTestId("savings-coverage")).toContainText("Checked 1 of 5 grocery lines");
  await expect(page.getByTestId("savings-coverage")).toContainText("1 not in Árfigyelő");
  await expect(page.getByTestId("savings-coverage")).toContainText("1 match is unsure and not counted");
  const lines = page.getByTestId("savings-line");
  await expect(lines).toHaveCount(5);
  await expect(lines.nth(1)).toContainText("Same product at Tesco");
  await expect(lines.nth(0)).toContainText("Only listed at Tesco");
  await expect(lines.nth(2)).toContainText("Unsure match, not counted");
  await expect(page.getByTestId("savings")).toContainText("Árfigyelő, GVH, data from 2026-12-01");
  expect(errors).toEqual([]);
});

test("the swap toggle changes the number and turns back off", async ({ page }) => {
  await page.goto("/scan?sample=1");
  const big = page.getByTestId("savings-big");
  await expect(big).toContainText(/201/);
  await page.getByTestId("savings-swaps").check();
  await expect(big).toContainText("could have saved");
  await expect(big).toContainText(/1[\s  ]?001/);
  await page.getByTestId("savings-swaps").uncheck();
  await expect(big).toContainText("You overpaid");
  await expect(big).toContainText(/201/);
});

test("an added receipt fills the ledger and keeps its report after a reload", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/scan?sample=1");
  await expect(page.getByTestId("savings-big")).toContainText(/201/);
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByText("Receipt added")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0]);
  expect(saved.priceCheck.overpaid).toBe(201);
  expect(saved.priceCheck.compared).toBe(1);
  expect(saved.savings.state).toBe("ok");

  await page.goto("/receipts");
  const overpaid = page.locator("p", { hasText: /^Overpaid$/ }).locator("xpath=..");
  await expect(overpaid).toContainText(/201/);
  await expect(page.getByText("Per year")).toBeVisible();

  await page.goto(`/receipts/${encodeURIComponent(saved.id)}`);
  await page.reload();
  await expect(page.getByTestId("savings-big")).toContainText(/201/);
  // The receipt page lists a reason per grocery line.
  await expect(page.getByTestId("savings").getByTestId("savings-line")).toHaveCount(5);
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
  await expect(page.getByTestId("savings-empty")).toContainText("Nothing on this receipt is in Árfigyelő");
  await page.goto("/receipts");
  const overpaid = page.locator("p", { hasText: /^Overpaid$/ }).locator("xpath=..");
  await expect(overpaid).toContainText("Not checked yet");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0]);
  expect(stored.priceCheck ?? null).toBeNull();
});

test("receipts saved before F3 and F5 still open", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/scan?sample=1");
  await expect(page.getByTestId("savings-big")).toBeVisible();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByText("Receipt added")).toBeVisible();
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
  await expect(page.locator("#receipt-items button[aria-expanded]").first()).toBeVisible();
  await expect(page.getByTestId("savings")).toHaveCount(0);
  await page.goto("/receipts");
  await expect(page.getByText("Not checked yet")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the panel is in Hungarian when the language is Hungarian", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: /Magyar/ }).click();
  await page.goto("/scan?sample=1");
  await expect(page.getByTestId("savings")).toContainText("Megtakarítás-ellenőrzés");
  await expect(page.getByTestId("savings-big")).toContainText("Ennyivel fizetett többet");
  await expect(page.getByTestId("savings-big")).toContainText(/201/);
  await expect(page.getByTestId("savings-coverage")).toContainText("élelmiszertételből 1-et ellenőriztünk");
});
