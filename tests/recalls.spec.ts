import { expect, test } from "@playwright/test";

// Product recall watcher: the Belvárosi Áruház sample has a face cream that is on the
// EU Safety Gate list (built-in alert, the server runs offline in tests).
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("a recalled product shows a warning on the home page and the recalls page", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi/ })
    .click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/");
  const card = page.getByTestId("recall-card");
  await expect(card).toContainText("1 of your products was recalled");
  await expect(card).toContainText("Nivea Anti Wrinkle day cream");
  // Laid out like the price drop card: the risk level, no risk-type label.
  await expect(card.getByTestId("recall-row")).toContainText("Serious risk");
  await expect(card).not.toContainText("Chemical");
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
    page.getByText(/No recall found among your \d+ products/),
  ).toBeVisible();
});

test("a recalled product gets a red R on every list, can be filtered, and the mark can be turned off", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi/ })
    .click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/library");
  const marks = page.getByTestId("recall-mark");
  await expect(marks).toHaveCount(1);
  await expect(marks).toHaveText("R");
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
  await page.getByLabel("Show the red R on every list").uncheck();
  await page.goto("/library");
  await expect(page.getByTestId("item-link").first()).toBeVisible();
  await expect(page.getByTestId("recall-mark")).toHaveCount(0);
});

test("the recall mark letter follows the language", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi/ })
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
  await expect(page.getByTestId("recall-mark")).toHaveText("V");
});

test("the item page has a recall warning that opens the Recalls page", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page
    .getByRole("region", { name: "Choose sample receipts" })
    .getByRole("button", { name: /Belvárosi/ })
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
