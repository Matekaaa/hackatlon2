import { expect, test } from "@playwright/test";

// The big demo receipt is the one-tap main sample: a button at the top of the
// picker, and /scan?sample=demo for the presenter. No Gemini key needed.
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("one tap in the sample picker loads the demo receipt", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  const demo = page.getByTestId("sample-demo");
  await expect(demo).toBeInViewport();
  await demo.click();
  await expect(page.getByRole("region", { name: "Choose sample receipts" })).toHaveCount(0);
  await expect(page.getByText("Belvárosi Áruház webshop").first()).toBeVisible();
  await expect(page.getByText("Sample: stored answer, not read by AI")).toBeVisible();
  await expect(page.getByTestId("duplicate-warning")).toHaveCount(0);
});

test("the demo receipt is the only sample in the picker", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  const pick = page.getByRole("region", { name: "Choose sample receipts" });
  await expect(pick.getByTestId("sample-demo")).toBeVisible();
  await expect(pick.getByRole("button", { name: /Tesco|eMAG|Belvárosi Áruház Budapest/ })).toHaveCount(0);
  await expect(pick.getByRole("button", { name: /to check|Select all/ })).toHaveCount(0);
});

test("/scan?sample=demo loads the demo receipt straight away", async ({ page }) => {
  await page.goto("/scan?sample=demo");
  await expect(page.getByText("Belvárosi Áruház webshop").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Add receipt/ })).toBeVisible();
});

test("the demo receipt's savings use the real shop offers, with their links", async ({ page }) => {
  await page.goto("/scan?sample=demo");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  const card = page.getByTestId("savings");
  // TV 329 990 -> 239 900 and headphones 119 990 -> 90 490: 119 590 Ft.
  await expect(card.getByTestId("savings-big")).toContainText("Árukereső", { timeout: 20_000 });
  await expect(card.getByTestId("savings-big")).toContainText(/119[\s ,.]?590/);
  // The TV and headphones are a one-off, never "a year": no one buys a TV weekly.
  await expect(card.getByTestId("savings-ontable")).toContainText(/still on the table: 119[\s ,.]?590/);
  await expect(card.getByTestId("savings-yearly")).not.toContainText(/6[\s ,.]?218/);
  await card.getByTestId("savings-how").locator("summary").click();
  await expect(card.getByText(/euronics\.hu/).first()).toBeVisible();
  await expect(card.getByRole("link", { name: "arukereso.hu" }).first()).toHaveAttribute("href", /arukereso\.hu\/televizio/);
  await page.screenshot({ path: "/tmp/demo-savings.png", fullPage: true });
});
