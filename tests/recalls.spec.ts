import { expect, test } from "@playwright/test";

// Product recall watcher: the Rossmann sample has a face cream that is on the
// EU Safety Gate list (built-in alert, the server runs offline in tests).
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("a recalled product shows a warning on the home page and the recalls page", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: /Rossmann/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByText("Receipt added")).toBeVisible();

  await page.goto("/");
  const card = page.getByTestId("recall-card");
  await expect(card).toContainText("1 of your products was recalled");
  await expect(card).toContainText("Nivea Anti Wrinkle day cream");
  await card.click();

  const hit = page.getByTestId("recall-hit");
  await expect(hit).toHaveCount(1);
  await expect(hit).toContainText("SR/03529/26");
  await expect(hit).toContainText("Same brand and product name");
  await expect(hit.getByRole("link", { name: /Official notice/ })).toHaveAttribute(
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
  await expect(page.getByText("Receipt added")).toBeVisible();
  await page.goto("/recalls");
  await expect(page.getByText(/No recall found among your \d+ products/)).toBeVisible();
});
