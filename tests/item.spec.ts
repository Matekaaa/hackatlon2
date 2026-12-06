import { expect, test } from "@playwright/test";

// Items open on their own page; edits there wait for Save.
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    // The defaults before Dec 2026, which these checks were written for.
    localStorage.setItem("autoStar", "true"); localStorage.setItem("receiptAutoStar", "true"); localStorage.setItem("recallMarks", "true"); localStorage.setItem("itemViewAuto", "false");
  });
});

const savedLine = (page: import("@playwright/test").Page, raw: string) =>
  page.evaluate(
    (raw) => JSON.parse(localStorage.getItem("receipts")!)[0].lines.find((l: { rawName: string }) => l.rawName.startsWith(raw)),
    raw,
  );

test("an item opens on its own page; changes wait for Save, and a new category moves the address", async ({ page }) => {
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/library");
  await page.getByTestId("item-link").filter({ hasText: /Lenovo/ }).click();
  await expect(page).toHaveURL(/\/categories\/tech\/[^/]+$/);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lenovo");
  // Read-only until Edit: no kind switch, no category picker, no delete.
  await expect(page.getByRole("group", { name: /Kind of Lenovo/ })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: /Category of Lenovo/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete item" })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const kind = page.getByRole("group", { name: /Kind of Lenovo/ });
  const valuable = kind.getByRole("button", { name: "Valuable", exact: true });
  const consumable = kind.getByRole("button", { name: "Consumable", exact: true });

  // Switching to Consumables: the item stays on screen, nothing is stored yet.
  await consumable.click();
  await expect(consumable).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lenovo");
  await expect(page.getByText("You have unsaved changes.")).toBeVisible();
  expect(await savedLine(page, "LENOVO")).not.toMatchObject({ kindEdited: true });
  // Solid, so the page underneath never shows through it.
  const bg = await page.getByTestId("unsaved-bar").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toMatch(/^rgb\(/);

  // While there are changes, the bar is the way out (no Done button).
  await expect(page.getByRole("button", { name: "Done", exact: true })).toHaveCount(0);

  // Discard: back to how it was, and out of editing.
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByText("You have unsaved changes.")).toHaveCount(0);
  await expect(kind).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  expect(await savedLine(page, "LENOVO")).not.toMatchObject({ kindEdited: true });
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(valuable).toHaveAttribute("aria-pressed", "true");

  // A new category, saved: the page moves to the item's new address.
  await page.getByRole("combobox", { name: /Category of Lenovo/ }).selectOption("home");
  expect((await savedLine(page, "LENOVO")).category).toBe("tech");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(new RegExp(`/categories/home/${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lenovo");
  expect((await savedLine(page, "LENOVO")).category).toBe("home");
  // Saving ends editing.
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();

  // The old address still finds it.
  await page.goto(`/categories/tech/${id}`);
  await expect(page).toHaveURL(/\/categories\/home\//);
});

test("on a phone, receipts being scanned show above the scan buttons; no model or line count", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/scan?sample=1");
  const queue = page.locator("#scan-queue");
  await expect(queue).toBeVisible();
  const q = (await queue.boundingBox())!;
  const tile = (await page.getByRole("button", { name: /Use a sample receipt/ }).boundingBox())!;
  expect(q.y).toBeLessThan(tile.y);
  await expect(page.getByText(/lines? adds? up to the total|Read live by/)).toHaveCount(0);
});

test("on a phone, adding receipts scrolls up to the To check heading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: /Belvárosi Áruház Budapest/ }).click();
  const add = page.getByRole("button", { name: "Add 1 to check" });
  await add.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 3000); // the page is scrolled down, at the scan buttons
  await add.click();
  const heading = page.getByRole("heading", { name: /To check · 1/ });
  await expect(heading).toBeInViewport();
  await expect.poll(async () => (await heading.boundingBox())!.y).toBeLessThan(200);
});

test("on a phone, opening a fold grows the page downwards, its header stays put", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 900 });
  await page.goto("/scan?sample=1");
  const summary = page.locator("[data-testid=review-lines] > summary");
  await expect(summary).toBeVisible();
  await summary.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 150));
  const before = (await summary.boundingBox())!.y;
  await summary.click();
  await expect(page.locator("[data-testid=review-lines] ul").first()).toBeVisible();
  // No "Edit items" heading and its text under the fold's own title.
  await expect(page.getByText("Edit items")).toHaveCount(0);
  expect(Math.abs((await summary.boundingBox())!.y - before)).toBeLessThan(2);
});

test("leaving the scan page clears its added receipts; phones get no overview button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await expect(page.getByRole("link", { name: /See your spending overview/ })).toBeHidden();
  // One plain "Open receipt" button, no arrows.
  await expect(page.getByRole("link", { name: "Open receipt", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Open receipt", exact: true }).click();
  await expect(page).toHaveURL(/\/receipts\//);
  await page.goBack();
  await expect(page).toHaveURL(/\/scan/);
  await expect(page.getByRole("button", { name: /Use a sample receipt/ })).toBeVisible();
  await expect(page.locator("#scan-added")).toHaveCount(0);
});

test("after adding: back at the top, no item lists, overview left and open receipt right", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/scan?sample=1");
  const add = page.getByRole("button", { name: /Add receipt/ });
  await add.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 3000);
  await add.click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  // The receipt's lines were checked before adding; its page has them.
  const added = page.locator("#scan-added");
  await expect(added.getByRole("heading", { name: "Consumables" })).toHaveCount(0);
  await expect(added.getByRole("heading", { name: "Valuables" })).toHaveCount(0);
  // Opposite ends: the tinted overview left, the plain Open receipt right.
  const open = (await page.getByTestId("open-added-receipt").boundingBox())!;
  const overview = (await page.getByTestId("see-overview").boundingBox())!;
  const row = (await added.boundingBox())!;
  expect(Math.abs(overview.x - row.x)).toBeLessThan(2);
  expect(Math.abs(open.x + open.width - (row.x + row.width))).toBeLessThan(2);
  await expect(page.getByTestId("see-overview")).toHaveClass(/sm:bg-tint/);
  await expect(page.getByTestId("open-added-receipt")).not.toHaveClass(/bg-tint/);
});

test("the empty home page only offers scanning, not the sample receipt", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const scan = page.getByRole("link", { name: /Scan a receipt/ }).first();
  await expect(scan).toHaveAttribute("href", "/scan");
  await expect(page.locator("main").getByText(/sample receipt/i)).toHaveCount(0);
  await scan.click();
  await expect(page).toHaveURL(/\/scan$/);
});

test("the warranty help page has no list of problem blocks", async ({ page }) => {
  await page.goto("/warranties/help");
  await expect(page.getByRole("heading", { name: /Help with a purchase/i })).toBeVisible();
  await expect(page.locator("main li").filter({ hasText: /faulty or stopped|damaged in an accident|was stolen|want to return it/ })).toHaveCount(0);
});

test("item pages open compact by default; the switch shows the details for this visit only, Settings changes the default", async ({ page }) => {
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await page.goto("/library");
  await page.getByTestId("item-link").filter({ hasText: /Lenovo/ }).click();
  await expect(page).toHaveURL(/\/categories\/tech\//);
  const url = page.url();
  const view = page.getByTestId("view-switch");

  // Compact: the essentials and the end dates, no receipt, actions or category.
  await expect(view).toHaveAttribute("aria-checked", "false");
  await expect(view).not.toHaveText(/\S/); // a picture only, no text
  await expect(page.getByText("Category", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Saved receipt" })).toHaveCount(0);
  await expect(page.getByTestId("twin-warranty")).toBeVisible();
  // No "!" in the banner: the guarantee tag already says how much is left.
  await expect(page.getByTestId("item-banner").getByTestId("soon-mark")).toHaveCount(0);
  await expect(page.getByTestId("item-banner").getByTestId("item-guarantee-tag")).toBeVisible();
  await expect(page.getByTestId("twin-warranty")).toContainText("Ends soon");

  // Detailed, for this visit.
  await view.click();
  await expect(view).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("Category", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Saved receipt" })).toBeVisible();
  // Editing always shows everything, and the switch steps aside.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(view).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete item" })).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();

  // Leaving and coming back: compact again.
  await page.goto("/library");
  await page.goto(url);
  await expect(page.getByTestId("view-switch")).toHaveAttribute("aria-checked", "false");

  // Settings: open in detailed.
  await page.goto("/settings");
  const setting = page.getByTestId("view-switch");
  await setting.click();
  await expect(setting).toHaveAttribute("aria-checked", "true");
  await page.goto(url);
  await expect(page.getByTestId("view-switch")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("Category", { exact: true })).toBeVisible();
});

test("advanced settings: item view first, checkboxes off except picking the view by screen size", async ({ page }) => {
  await page.evaluate(() => localStorage.clear());
  await page.goto("/settings");
  const advanced = page.getByTestId("settings-group").filter({ hasText: "Advanced settings" }).first();
  await expect(advanced.getByRole("heading").first()).toHaveText("Item pages open in");
  const auto = advanced.getByRole("checkbox", { name: /Pick by screen size/ });
  await expect(auto).toBeChecked();
  for (const box of await advanced.getByRole("checkbox").all()) {
    if ((await box.getAttribute("aria-label")) === null && (await box.evaluate((el) => el.closest("label")?.textContent ?? "")).startsWith("Pick by screen size")) continue;
    await expect(box).not.toBeChecked();
  }
  // Picking by screen size greys the switch; unticking it frees the switch.
  const view = advanced.getByTestId("view-switch");
  await expect(view).toBeDisabled();
  await expect(view).toHaveAttribute("aria-checked", "true"); // a wide screen: detailed
  await auto.uncheck();
  await expect(view).toBeEnabled();
  await expect(view).toHaveAttribute("aria-checked", "false"); // the stored view: compact
  await view.click();
  await expect(view).toHaveAttribute("aria-checked", "true");
  // Ticking it again forgets the stored view.
  await auto.check();
  expect(await page.evaluate(() => localStorage.getItem("itemView"))).not.toBe(JSON.stringify("detailed"));
  // A phone: compact.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(view).toHaveAttribute("aria-checked", "false");
});
