import { expect, test } from "@playwright/test";

// Idea #71: a running guarantee can be saved to the calendar as an .ics file.
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByText("Receipt added")).toBeVisible();
});

test("one item and the whole warranty list download as .ics", async ({ page }) => {
  await page.goto("/warranties/tech");
  const active = page.locator("#warranty-active");
  await active.locator("button[aria-expanded]").first().click();

  const one = page.waitForEvent("download");
  await active.getByRole("button", { name: "📅 Add to calendar" }).first().click();
  const file = await one;
  expect(file.suggestedFilename()).toMatch(/^guarantee-.+\.ics$/);
  const ics = await (await file.createReadStream()).toArray().then((b) => Buffer.concat(b).toString());
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toMatch(/DTSTART;VALUE=DATE:\d{8}/);
  expect(ics).toContain("TRIGGER:-P7D");
  await expect(active.getByRole("link", { name: "Google Calendar" }).first()).toHaveAttribute(
    "href",
    /calendar\.google\.com/,
  );

  const allButton = active.getByRole("button", { name: /📅 Add \d+ to calendar/ });
  const n = Number((await allButton.textContent())!.match(/\d+/)![0]);
  expect(n).toBeGreaterThan(1);
  const all = page.waitForEvent("download");
  await allButton.click();
  const many = await (await (await all).createReadStream()).toArray().then((b) => Buffer.concat(b).toString());
  expect(many.match(/BEGIN:VEVENT/g)?.length).toBe(n);
});
