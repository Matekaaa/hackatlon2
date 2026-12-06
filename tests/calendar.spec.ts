import { expect, test } from "@playwright/test";

// Idea #71: a running guarantee can be saved to the calendar as an .ics file.
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  // These checks read the item page's details: open it in the detailed view.
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
    localStorage.setItem("itemView", JSON.stringify("detailed"));
  });
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
});

test("one item and the whole warranty list download as .ics", async ({ page }) => {
  await page.goto("/warranties/tech");
  const active = page.locator("#warranty-active");
  // A row opens the item's own page.
  await active.getByTestId("item-link").first().click();
  await expect(page).toHaveURL(/\/categories\/tech\/.+/);
  const main = page.locator("main");

  const one = page.waitForEvent("download");
  await main.getByRole("button", { name: "Add to calendar", exact: true }).first().click();
  const file = await one;
  expect(file.suggestedFilename()).toMatch(/^guarantee-.+\.ics$/);
  const ics = await (await file.createReadStream()).toArray().then((b) => Buffer.concat(b).toString());
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toMatch(/DTSTART;VALUE=DATE:\d{8}/);
  expect(ics).toContain("TRIGGER:-P7D");
  await expect(main.getByRole("link", { name: "Google Calendar" }).first()).toHaveAttribute(
    "href",
    /calendar\.google\.com/,
  );
  await page.goBack();

  // Several at once: pick them, then add. The square picks all, then the
  // starred ones, then none.
  await expect(active.getByRole("button", { name: /Add \d+ to calendar/ })).toHaveCount(0);
  await active.getByRole("button", { name: "Unstar item" }).first().click(); // one unstarred
  await active.getByRole("button", { name: "Add to calendar…" }).click();
  // Rows select, they do not open the item page.
  await expect(active.getByTestId("item-link")).toHaveCount(0);
  const add = active.getByRole("button", { name: /Add \d+ to calendar/ });
  await expect(add).toHaveText("Add 0 to calendar");
  await expect(add).toBeDisabled();

  const square = active.getByRole("checkbox");
  await square.click();
  await expect(square).toHaveAttribute("aria-checked", "true");
  const n = Number((await add.textContent())!.match(/\d+/)![0]);
  expect(n).toBeGreaterThan(1);
  await expect(active.locator('button[aria-pressed="true"]:not([aria-label])')).toHaveCount(n);

  await square.click(); // starred only
  const starred = await active.getByRole("button", { name: "Unstar item" }).count();
  expect(starred).toBeGreaterThan(0);
  expect(starred).toBeLessThan(n);
  await expect(add).toHaveText(`Add ${starred} to calendar`);
  await square.click(); // none
  await expect(add).toHaveText("Add 0 to calendar");

  // Cancel leaves picking; rows open again.
  await active.getByRole("button", { name: "Cancel" }).click();
  await expect(active.getByRole("checkbox")).toHaveCount(0);
  await active.getByRole("button", { name: "Add to calendar…" }).click();

  // Pick two rows by hand and add them.
  const rows = active.locator("button[aria-pressed]:not([aria-label])");
  await rows.nth(0).click();
  await rows.nth(1).click();
  await expect(rows.nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(add).toHaveText("Add 2 to calendar");
  const all = page.waitForEvent("download");
  await add.click();
  const many = await (await (await all).createReadStream()).toArray().then((b) => Buffer.concat(b).toString());
  expect(many.match(/BEGIN:VEVENT/g)?.length).toBe(2);
  await expect(active.getByRole("checkbox")).toHaveCount(0);
});

test("the warranty page and item details have no help button; details are one fact per row", async ({
  page,
}) => {
  await page.goto("/warranties/tech");
  await expect(page.locator("main").getByText(/Something broke|Get help|Something wrong/)).toHaveCount(0);
  const active = page.locator("#warranty-active");
  await active.getByTestId("item-link").first().click();
  const details = page.locator("[data-testid=item-page]:visible");
  // The end dates are shown once, in the twin card's guarantee block.
  await expect(details.getByTestId("twin-guarantees")).toBeVisible();
  await expect(details.getByText(/^ ?until /)).toHaveCount(0);

  // Phone: no calendar buttons.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(details.getByRole("button", { name: "Add to calendar", exact: true })).toBeHidden();
  await expect(details.getByTestId("twin-legal")).toBeVisible();
});
