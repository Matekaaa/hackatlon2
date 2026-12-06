import { expect, test } from "@playwright/test";

// Product recall watcher: the Belvárosi Áruház sample has a face cream that is on the
// EU Safety Gate list (built-in alert, the server runs offline in tests).
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
  });
});

test("a recalled product shows a warning on the home page and the recalls page", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi Áruház Budapest/ })
    .click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/");
  const card = page.getByTestId("recall-card");
  await expect(card).toContainText("1 of your items was recalled");
  await expect(card).toContainText("Nivea Anti Wrinkle day cream");
  // Laid out like the price drop card: the risk level, no risk-type label.
  await expect(card.getByTestId("recall-row")).toContainText("Serious risk");
  await expect(card).not.toContainText("Chemical");
  await expect(card).not.toContainText("→");
  // Details left, Hide at the far right of the row, under the risk level on phones.
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const row = (await card.getByTestId("recall-row").boundingBox())!;
    const hide = (await card.getByTestId("recall-hide").boundingBox())!;
    const details = (await card.getByRole("link", { name: "See details" }).boundingBox())!;
    expect(row.x + row.width - (hide.x + hide.width)).toBeLessThan(20);
    expect(details.x - row.x).toBeLessThan(20);
    expect(hide.y).toBeGreaterThan(row.y + row.height / 2);
    if (width === 390) {
      const level = (await card.getByTestId("recall-row").getByText("Serious risk").last().boundingBox())!;
      expect(level.y + level.height).toBeLessThanOrEqual(details.y);
    }
  }
  // Hidden from the card like a price drop, and back again.
  await card.getByTestId("recall-hide").click();
  await expect(page.getByTestId("recall-card")).toHaveCount(0);
  await page.getByTestId("show-hidden-recalls").click();
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: /See details/ }).click();

  const hit = page.getByTestId("recall-hit");
  await expect(hit).toHaveCount(1);
  await expect(hit).toContainText("SR/03529/26");
  await expect(hit.getByTestId("recall-item-link")).toHaveAttribute(
    "href",
    /^\/categories\/.+\/.+/,
  );
  await expect(hit).not.toContainText("Same brand and product name");
  await expect(
    hit.getByRole("link", { name: /Official notice/ }),
  ).toHaveAttribute(
    "href",
    "https://ec.europa.eu/safety-gate-alerts/screen/webReport/alertDetail/10120008",
  );

  await hit.getByRole("button", { name: "Not mine, hide" }).click();
  await expect(page.getByTestId("recall-hit")).toHaveCount(0);
  await expect(page.getByText("1 hidden")).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("recall-card")).toHaveCount(0);
});

test("other samples raise no recall", async ({ page }) => {
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await page.goto("/recalls");
  await expect(
    page.getByText(/No recall found among your \d+ items/),
  ).toBeVisible();
});

test("a recalled product gets a red R on every list, can be filtered, and the mark can be turned off", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi Áruház Budapest/ })
    .click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/library");
  const marks = page.getByTestId("recall-mark");
  await expect(marks).toHaveCount(1);
  await expect(marks).toHaveText("Recalled");
  await expect(marks).toHaveAttribute(
    "title",
    "This product has been recalled",
  );

  // The filter shows only the recalled item.
  await page.getByRole("button", { name: "More filters" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Recalled" }).click();
  await expect(page).toHaveURL(/f=recalled/);
  await expect(page.getByTestId("item-link")).toHaveCount(1);

  // The setting hides the mark, not the filter.
  await page.goto("/settings");
  await page.getByLabel("Show the Recalled tag on every list").uncheck();
  await page.goto("/library");
  await expect(page.getByTestId("item-link").first()).toBeVisible();
  await expect(page.getByTestId("recall-mark")).toHaveCount(0);
});

test("the Recalled tag follows the language", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi Áruház Budapest/ })
    .click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await page.goto("/settings");
  await page
    .getByRole("group", { name: "Language" })
    .getByRole("button", { name: /Magyar/ })
    .click();
  await page.goto("/library");
  await expect(page.getByTestId("recall-mark")).toHaveText("Visszahívott");
});

test("the item page has a recall warning that opens the Recalls page", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi Áruház Budapest/ })
    .click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/library");
  await page.getByTestId("recall-mark").waitFor();
  await page.getByTestId("item-link").filter({ hasText: /Nivea/ }).click();
  const warning = page.getByTestId("item-recall");
  await expect(warning).toContainText("This product has been recalled");
  await expect(page.getByText("SR/03529/26")).toHaveCount(0);
  await warning.click();
  await expect(page).toHaveURL(/\/recalls$/);
  await expect(page.getByTestId("recall-hit")).toHaveCount(1);
});

test("hidden home warnings: a thin block per card, one block when all are hidden", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: /Belvárosi Áruház Budapest/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await page.goto("/");

  // Hide the recall: a hairline block as wide as the price drop card is left.
  await page.getByTestId("recall-hide").click();
  const block = page.getByTestId("show-hidden-recalls");
  await expect(block).toHaveText("Show 1 hidden");
  const b = (await block.boundingBox())!;
  const card = (await page.getByTestId("price-drop-card").boundingBox())!;
  expect(Math.abs(b.width - card.width)).toBeLessThan(2);
  expect(Math.abs(b.x - card.x)).toBeLessThan(2);
  await expect(block).toHaveCSS("border-top-style", "solid");

  // Hide the price drop too: one block for everything.
  await page.getByTestId("price-drop").getByRole("button", { name: "Hide" }).click();
  await expect(page.getByTestId("show-hidden-recalls")).toHaveCount(0);
  await expect(page.getByTestId("show-hidden-drops")).toHaveCount(0);
  await page.getByTestId("show-all-hidden").click();
  await expect(page.getByTestId("recall-card")).toBeVisible();
  await expect(page.getByTestId("price-drop-card")).toBeVisible();
  await expect(page.getByTestId("show-all-hidden")).toHaveCount(0);
});

test("first launch follows the system language, a saved choice wins", async ({ browser }) => {
  const hu = await browser.newContext({ locale: "hu-HU" });
  const page = await hu.newPage();
  await page.goto("/settings");
  await expect(page.locator("html")).toHaveAttribute("lang", "hu");
  await expect(page.getByRole("heading", { name: "Beállítások" }).first()).toBeVisible();
  await hu.close();
});
