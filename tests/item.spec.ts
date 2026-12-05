import { expect, test } from "@playwright/test";

// Items open on their own page; edits there wait for Save.
test.beforeEach(async ({ page, request }) => {
  await request.delete("/api/receipts");
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

const savedLine = (page: import("@playwright/test").Page, raw: string) =>
  page.evaluate(
    (raw) => JSON.parse(localStorage.getItem("receipts")!)[0].lines.find((l: { rawName: string }) => l.rawName.startsWith(raw)),
    raw,
  );

test("an item opens on its own page; changes wait for Save, and a new category moves the address", async ({ page }) => {
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByText("Receipt added")).toBeVisible();

  await page.goto("/library");
  await page.getByTestId("item-link").filter({ hasText: /Lenovo/ }).click();
  await expect(page).toHaveURL(/\/categories\/tech\/[^/]+$/);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lenovo");
  const kind = page.getByRole("group", { name: /Kind of Lenovo/ });
  const valuable = kind.getByRole("button", { name: "Valuable (digital twin)" });
  const consumable = kind.getByRole("button", { name: "Consumable (used up)" });

  // Switching to Consumables: the item stays on screen, nothing is stored yet.
  await consumable.click();
  await expect(consumable).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lenovo");
  await expect(page.getByText("You have unsaved changes.")).toBeVisible();
  expect(await savedLine(page, "LENOVO")).not.toMatchObject({ kindEdited: true });

  // Discard: back to how it was.
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(valuable).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("You have unsaved changes.")).toHaveCount(0);

  // A new category, saved: the page moves to the item's new address.
  await page.getByRole("combobox", { name: /Category of Lenovo/ }).selectOption("home");
  expect((await savedLine(page, "LENOVO")).category).toBe("tech");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(new RegExp(`/categories/home/${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lenovo");
  expect((await savedLine(page, "LENOVO")).category).toBe("home");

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

test("the warranty help page lists the problems as plain text, not buttons", async ({ page }) => {
  await page.goto("/warranties/help");
  await expect(page.getByRole("heading", { name: /Help with a purchase/i })).toBeVisible();
  await expect(page.getByText("Pick an item below, then you can choose one of these:")).toBeVisible();
  const cases = page.getByTestId("help-cases").locator("li");
  await expect(cases).toHaveCount(4);
  await expect(cases.filter({ hasText: "You want to return it" })).toBeVisible();
  // Nothing in the list looks or acts like a button or a link.
  await expect(page.getByTestId("help-cases").locator("a, button")).toHaveCount(0);
  for (const li of await cases.all()) {
    const look = await li.evaluate((e) => {
      const s = getComputedStyle(e);
      return { bg: s.backgroundColor, border: s.borderTopWidth, shadow: s.boxShadow };
    });
    expect(look).toEqual({ bg: "rgba(0, 0, 0, 0)", border: "0px", shadow: "none" });
  }
});
