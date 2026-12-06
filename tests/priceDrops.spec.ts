import { expect, test } from "@playwright/test";

// Price drop watcher. Demo: the Belvárosi Áruház sample has built-in "now"
// prices (src/lib/priceDrops/drops.ts). Real path: the fixture Árfigyelő table
// lists EAN 5998200462344 (Mizo tejföl) at Spar from 449 Ft.
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
  });
});

const today = () => new Date().toISOString().slice(0, 10);

test("sample receipts show a price drop card with what to do", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("priceDropConsumables", "true"));
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  const pick = page.getByRole("region", { name: "Choose sample receipts" });
  await pick.getByRole("button", { name: /Belvárosi Áruház Budapest/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).first().click();

  await page.goto("/");
  const card = page.getByTestId("price-drop-card");
  await expect(card).toContainText("2 items you bought got cheaper");
  const coffee = page.getByTestId("price-drop").filter({ hasText: "Philips EP2231" });
  await expect(coffee).toContainText(/20[\s  ]?000/);
  await expect(coffee).toContainText("Even cheaper at eMAG");
  await expect(coffee).not.toContainText("to refund the difference");
  await expect(coffee).toContainText("Demo price (sample receipt)");
  // Over the auto-star amount, so it is watched for notifications too.
  await expect(coffee).toContainText("Watched");

  // Under the tags, on every screen: the link left, Hide at the far right.
  const row = (await coffee.boundingBox())!;
  const tag = (await coffee.getByText("Watched").boundingBox())!;
  const open = (await coffee.getByRole("link", { name: "Item", exact: true }).boundingBox())!;
  const hide = (await coffee.getByRole("button", { name: "Hide" }).boundingBox())!;
  expect(open.y).toBeGreaterThan(tag.y + tag.height - 2);
  expect(Math.abs(hide.y - open.y)).toBeLessThan(6);
  expect(row.x + row.width - (hide.x + hide.width)).toBeLessThan(20);
  await expect(coffee).not.toContainText("→");

  // The link opens the item itself, not its receipt.
  await coffee.getByRole("link", { name: "Item", exact: true }).click();
  await expect(page).toHaveURL(/\/categories\/[^/]+\/.+/);
  await expect(page.getByTestId("item-page").filter({ visible: true })).toContainText("Philips EP2231");
  await page.goBack();

  await page.getByTestId("price-drop").filter({ hasText: "Balea" }).getByRole("button", { name: "Hide" }).click();
  await expect(page.getByTestId("price-drop")).toHaveCount(1);
  // Hiding can be undone.
  await page.getByTestId("show-hidden-drops").click();
  await expect(page.getByTestId("price-drop")).toHaveCount(2);
  await expect(page.getByTestId("show-hidden-drops")).toHaveCount(0);
});

test("a real Árfigyelő price below what was paid at the same chain is a drop", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("priceDropConsumables", "true"));
  await page.evaluate((date) => {
    const line = {
      rawName: "MIZO TEJFOL 20% 330G", productName: "Mizo sour cream 20% 330 g", productNameHu: "Mizo tejföl 20% 330 g",
      quantity: 2, unitPrice: 549, lineTotal: 1098, category: "groceries", guaranteeEnds: null,
      match: { ean: "5998200462344", confidence: 0.95, method: "fuzzy", storeTracked: true, candidates: [] },
    };
    const r = {
      id: `SPAR Budapest|${date}|1098`, savedAt: new Date().toISOString(), store: "SPAR Budapest", date,
      currency: "HUF", total: 1098, lines: [line], linesSum: 1098, sumMatches: true, source: "gemini",
    };
    localStorage.setItem("receipts", JSON.stringify([r]));
  }, today());
  await page.goto("/");
  const drop = page.getByTestId("price-drop");
  await expect(drop).toHaveCount(1);
  await expect(drop).toContainText("now 449 Ft at Spar");
  await expect(drop).toContainText(/200[\s\u00a0\u202f]Ft/);
  // Tesco lists it 1 Ft cheaper: too small to mention.
  await expect(drop).not.toContainText("Even cheaper");
  await expect(page.getByTestId("price-drop-card")).toContainText("Prices: Árfigyelő");
});

test("used-up goods are only checked for price drops when the setting is on", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  const pick = page.getByRole("region", { name: "Choose sample receipts" });
  await pick.getByRole("button", { name: /Belvárosi Áruház Budapest/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).first().click();

  // Off by default: the coffee machine only (Balea is a drugstore item).
  await page.goto("/");
  await expect(page.getByTestId("price-drop")).toHaveCount(1);
  await expect(page.getByTestId("price-drop")).toContainText("Philips EP2231");

  await page.goto("/settings");
  const box = page.getByTestId("drop-consumables");
  await expect(box).not.toBeChecked();
  await box.check();
  await page.goto("/");
  await expect(page.getByTestId("price-drop")).toHaveCount(2);
});

test("the online order sample has a big drop on the headphones, still returnable", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: /eMAG/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).first().click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/");
  const sony = page.getByTestId("price-drop").filter({ hasText: "Sony WH-1000XM5" });
  await expect(sony).toHaveCount(1);
  await expect(sony).toContainText(/35[\s  ]?000/);
  await expect(sony).toContainText("29%");
  await expect(sony).toContainText("Demo price (sample receipt)");
  // Delivered 11 days ago: 3 days of the online withdrawal are left.
  await expect(sony).toContainText(/withdraw/i);
});
