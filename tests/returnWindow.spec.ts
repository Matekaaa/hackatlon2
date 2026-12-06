import { expect, test } from "@playwright/test";

// F11: the 14-day return countdown on online orders, with an Árukereső link.
// The eMAG sample moves with the calendar: parcels delivered 11, 8 and 4
// days ago, so 3, 6 and 10 days are left (the e-bike, tent and shoes came
// in the first parcel).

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
});

test("online sample: countdown per parcel in three colours, Árukereső link on the twin", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: /eMAG/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).first().click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0].id as string);

  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const chips = page.locator("[data-testid=return-countdown]:visible");
  await expect(chips).toHaveCount(6); // every item, not the delivery fee
  const row = (name: RegExp) => page.getByTestId("item-link").filter({ hasText: name });
  await expect(row(/Sony/).getByTestId("return-countdown")).toHaveAttribute("data-level", "urgent");
  await expect(row(/Sony/)).toContainText("3 more days to send it back");
  await expect(row(/Logitech/).getByTestId("return-countdown")).toHaveAttribute("data-level", "soon");
  await expect(row(/Kindle/).getByTestId("return-countdown")).toHaveAttribute("data-level", "ok");
  await page.screenshot({ path: "test-results/return-list.png", fullPage: true });

  await row(/Sony/).click();
  const twin = page.locator("[data-testid=twin-card]:visible");
  await expect(twin.getByTestId("return-window")).toContainText("Return period ends");
  // The days left are a tag in the banner.
  await expect(twin.getByTestId("item-banner").getByTestId("return-countdown")).toHaveAttribute("data-level", "urgent");
  const link = twin.getByTestId("arukereso-link");
  await expect(link).toHaveText(/Check the price on Árukereső/);
  await expect(link).toHaveAttribute("href", /arukereso\.hu\/CategorySearch\.php\?st=Sony\+WH-1000XM5/);
  await expect(link).toHaveAttribute("target", "_blank");
  await twin.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/return-twin.png", fullPage: true });
});

test("the Returnable filter lists only online orders still inside their return period", async ({ page }) => {
  for (const store of [/eMAG/i, /Belvárosi Áruház Budapest/]) {
    await page.goto("/scan");
    await page.getByRole("button", { name: /Use a sample receipt/ }).click();
    await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: store }).click();
    await page.getByRole("button", { name: "Add 1 to check" }).click();
    await page.getByRole("button", { name: /Add receipt/ }).click();
    await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  }
  await page.goto("/library");
  await page.getByRole("button", { name: "More filters" }).click();
  await page.getByRole("menuitemcheckbox", { name: /Returnable/ }).click();
  await expect(page).toHaveURL(/f=returnable/);
  // The six eMAG items, nothing from the shop receipt, no receipts list.
  const links = page.getByTestId("item-link");
  await expect(links).toHaveCount(6);
  await expect(links.filter({ hasText: /Philips|HDMI/ })).toHaveCount(0);
  await expect(page.locator("[data-testid=item-link] [data-testid=return-countdown]:visible")).toHaveCount(6);
});

test("Warranties lists what runs out soon: return periods first here, a few at a time", async ({ page }) => {
  await page.goto("/warranties");
  await expect(page.getByRole("heading", { name: "Warranty Expiring Soon" })).toHaveCount(0);

  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: /eMAG/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).first().click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/warranties");
  const section = page.locator("#expiring-soon");
  await expect(section.getByRole("heading", { name: "Warranty Expiring Soon" })).toBeVisible();
  // Between the claim help and the categories.
  const order = await page.evaluate(() => {
    const at = (el: Element | null) => (el ? el.getBoundingClientRect().top : -1);
    return [at(document.querySelector('a[href="/warranties/help"]')), at(document.querySelector("#expiring-soon")), at(document.querySelector('a[href^="/warranties/"]:not([href$="help"])'))];
  });
  expect(order[0]).toBeLessThan(order[1]);
  expect(order[1]).toBeLessThan(order[2]);
  const rows = section.getByTestId("expiring-soon-item");
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("3 more days to send it back");
  await expect(rows.first()).toContainText("Send back by");
  await expect(rows.first().getByRole("progressbar")).toBeVisible();
  await expect(rows.first()).toHaveAttribute("data-kind", "return");
  // No small text under the title.
  await expect(section.locator("p")).toHaveCount(0);
  await rows.first().click();
  await expect(page.getByTestId("item-page")).toBeVisible();
});
