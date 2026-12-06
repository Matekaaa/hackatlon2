import { expect, test } from "@playwright/test";

// Back on every page but the home page: one step back in this tab, or the page
// one level up when the page was opened directly.
test("Back goes one step back, or one level up when opened directly", async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/");
  await expect(page.getByTestId("back")).toHaveCount(0);

  // Opened directly: up a level each time.
  await page.goto("/categories/tech");
  await page.getByTestId("back").click();
  await expect(page).toHaveURL(/\/library$/);
  await page.getByTestId("back").click();
  await expect(page).toHaveURL(/\/$/);

  // Reached by links: back the way it came, filters kept.
  await page.goto("/warranties");
  await page.goto("/library?f=valuable");
  await page.getByTestId("item-link").first().click();
  await expect(page.getByTestId("item-page")).toBeVisible();
  await page.getByTestId("back").click();
  await expect(page).toHaveURL(/\/library\?f=valuable$/);
});

test("the phone tab bar is a comfortable height", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const box = await page.locator("#tab-bar").boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(70);
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
});
