import { expect, test, type Page } from "@playwright/test";

// Scan the sample receipt (mock answer, no key) and add it.
async function addSample(page: Page) {
  await page.goto("/scan?sample=1");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("receipts")!)[0].id as string,
  );
}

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

test("a receipt page never links to itself", async ({ page }) => {
  const id = await addSample(page);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const list = page.locator("#receipt-items");
  const rows = list.getByTestId("item-link");
  await expect(rows.first()).toBeVisible();
  const linksHere = () =>
    page
      .locator("main a[href]")
      .evaluateAll((as) =>
        as
          .filter((a) => a.checkVisibility())
          .map((a) => new URL((a as HTMLAnchorElement).href).pathname),
      );
  expect(await linksHere()).not.toContain(new URL(page.url()).pathname);

  // An item page does not link to itself either.
  await rows.first().click();
  await expect(page).toHaveURL(/\/categories\/[^/]+\/.+/);
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  expect(await linksHere()).not.toContain(new URL(page.url()).pathname);
});

// The sample has 6 consumable and 6 valuable lines; repeat them n times.
async function repeatSample(page: Page, n: number) {
  await page.evaluate((n) => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    r[0].lines = Array.from({ length: n }, () => r[0].lines).flat();
    localStorage.setItem("receipts", JSON.stringify(r));
  }, n);
}

test("on a phone every list starts at its smallest page size", async ({ page }) => {
  await addSample(page);
  await repeatSample(page, 4); // 20 consumables, 24 valuables, 4 fees
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/library");
  const consumables = page.locator("#library-consumable");
  await expect(consumables.getByText("1–5 of 20")).toBeVisible();
  await expect(consumables.getByLabel("Per page")).toHaveValue("5");
  await expect(page).not.toHaveURL(/per=/);
  // A size picked by hand still sticks.
  await consumables.getByLabel("Per page").selectOption("10");
  await expect(page).toHaveURL(/[?&]cper=10(&|$)/);
  await expect(consumables.getByText("1–10 of 20")).toBeVisible();
});

test("page size and page typed into the address bar are clamped", async ({ page }) => {
  await addSample(page);
  await repeatSample(page, 40); // 200 consumables, 240 valuables, 40 fees
  const consumables = page.locator("#library-consumable");
  const valuables = page.locator("#library-valuable");

  await page.goto("/library?cper=999999&cpage=99999");
  // An unknown size falls back to the default (10, left out of the URL);
  // the page is clamped to the last one (200 / 10 → 20).
  await expect(page).toHaveURL(/[?&]cpage=20(&|$)/);
  await expect(page).not.toHaveURL(/per=/);
  await expect(consumables.getByText("191–200 of 200")).toBeVisible();
  await expect(valuables.getByText("1–10 of 240")).toBeVisible();

  await consumables.getByLabel("Per page").selectOption("25");
  await expect(page).toHaveURL(/[?&]cper=25(&|$)/);
  await expect(page).not.toHaveURL(/cpage=/);
  await expect(consumables.getByText("1–25 of 200")).toBeVisible();
  await expect(valuables.getByText("1–10 of 240")).toBeVisible();

  await page.goto("/library?cpage=abc&cper=-5&vpage=0");
  await expect(page).not.toHaveURL(/page=|per=/);
  await expect(consumables.getByText("1–10 of 200")).toBeVisible();
});

test("library groups page independently", async ({ page }) => {
  await addSample(page);
  // 5 consumables (no pager), 6 valuables (just over the smallest page
  // size, 5) and the paid warranty under Services & fees.
  await page.goto("/library");
  await expect(page.locator("#library-consumable")).toContainText("5");
  await expect(page.locator("#library-service")).toContainText("Extended warranty");
  await expect(page.getByLabel("Per page")).toHaveCount(1);

  await repeatSample(page, 6); // 30 + 36 + 6
  await page.goto("/library");
  const consumables = page.locator("#library-consumable");
  const valuables = page.locator("#library-valuable");
  await expect(page.getByLabel("Per page")).toHaveCount(3);
  await consumables.getByRole("button", { name: "Next page" }).click();
  await expect(consumables.getByText("11–20 of 30")).toBeVisible();
  await expect(valuables.getByText("1–10 of 36")).toBeVisible();
  await expect(page).toHaveURL(/[?&]cpage=2(&|$)/);

  // One group picked: only its pager.
  await page.getByRole("button", { name: "Valuables" }).click();
  await expect(page.getByLabel("Per page")).toHaveCount(1);
  await expect(valuables.getByText("1–10 of 36")).toBeVisible();
});

test("several receipts are checked one per page", async ({ page }) => {
  await page.goto("/scan");
  const sample = page.getByRole("button", { name: /Use a sample receipt/ });

  // The picker closes with × and adds nothing.
  await sample.click();
  await page.getByRole("button", { name: /Belvárosi Áruház Budapest/ }).click();
  await page.getByRole("button", { name: "Close without adding" }).click();
  await expect(page.getByText("Choose sample receipts")).toHaveCount(0);
  await expect(page.locator("#scan-queue")).toHaveCount(0);

  // Any combination goes straight to checking, without the AI.
  await sample.click();
  for (const store of [/Tesco Hipermarket/, /Belvárosi Áruház Budapest/, /eMAG/])
    await page.getByRole("button", { name: store }).click();
  await page.getByRole("button", { name: "Add 3 to check" }).click();
  const queue = page.locator("#scan-queue");
  await expect(queue.getByText("Reading the receipt…")).toHaveCount(0);
  await expect(queue.getByText("To check · 3")).toBeVisible();
  await expect(queue.getByText("1 of 3")).toBeVisible();
  await expect(queue.getByRole("button", { name: /Add receipt/ })).toHaveCount(1);

  // Rejecting drops it from the list; adding moves it to "Added".
  await queue.getByRole("button", { name: /Reject/ }).click();
  await expect(queue.getByText("To check · 2")).toBeVisible();
  await queue.getByRole("button", { name: /Add receipt/ }).click();
  await expect(queue.getByText("To check · 1")).toBeVisible();
  await queue.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.locator("#scan-queue")).toHaveCount(0);

  const added = page.locator("#scan-added");
  await expect(added.getByText("Added · 2")).toBeVisible();
  await expect(added.getByText("1 of 2")).toBeVisible();
  // No confirmation text: the heading says it, the receipt opens from a button.
  await expect(added.getByText("Receipt added.")).toHaveCount(0);
  await expect(added.getByRole("link", { name: "Open receipt" })).toHaveCount(1);

  // Several files at once: each is read on its own (no key here, so each fails
  // with its own message and can be dismissed).
  await page.locator('input[type="file"]').first().setInputFiles([
    { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") },
    { name: "b.png", mimeType: "image/png", buffer: Buffer.from("y") },
  ]);
  await expect(queue.getByText("To check · 2")).toBeVisible();
  await expect(queue.getByText(/a\.png: .*Receipt reading is not available/)).toBeVisible();
  await queue.getByRole("button", { name: "Dismiss" }).click();
  await expect(queue.getByText(/b\.png: .*Receipt reading is not available/)).toBeVisible();
});

test("receipts ledger lists, badges and deletes a receipt", async ({ page }) => {
  await page.goto("/receipts");
  await expect(page.getByText("No receipts yet")).toBeVisible();

  await addSample(page);
  await page.goto("/receipts");
  const row = page.locator("#receipt-ledger li").first();
  await expect(row).toContainText("Tesco");
  await expect(row).toContainText("Sample");
  await expect(row).toContainText(/\d+ warranties/);
  await expect(page.getByText(/December 2023 · 1 receipt ·/)).toBeVisible();

  await row.getByRole("button", { name: "Receipt actions" }).click();
  await row.getByRole("button", { name: /Delete receipt/ }).click();
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No receipts yet")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("receipts"))).toBe("[]");
});

test("library finds receipts, with their own pager", async ({ page }) => {
  await addSample(page);
  // 12 receipts on different days.
  await page.evaluate(() => {
    const [r] = JSON.parse(localStorage.getItem("receipts")!);
    const list = Array.from({ length: 12 }, (_, k) => {
      const date = `2026-11-${String(k + 1).padStart(2, "0")}`;
      return { ...r, date, id: `${r.store}|${date}|${r.total}` };
    });
    localStorage.setItem("receipts", JSON.stringify(list));
  });
  await page.goto("/library?f=receipts");
  const found = page.locator("#library-receipts");
  await expect(found).toContainText("Tesco");
  await expect(found.getByText("1–10 of 12")).toBeVisible();
  await expect(page.locator("#library-consumable")).toHaveCount(0);

  // In All, an item match also finds its receipt; the groups keep their pagers.
  await page.goto("/library?q=lego");
  await expect(page.locator("#library-valuable")).toContainText("LEGO");
  await expect(found.getByText("1–10 of 12")).toBeVisible();
});

test("Warranty Expiring Soon lists guarantees with under a month left, paid ones too", async ({ page }) => {
  await addSample(page);
  // Bought 3 years minus 10 days ago; the JBL has a paid extra year from the
  // receipt, so its guarantee (2 + 1 years) ends in 10 days.
  await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    const d = new Date(Date.now() + 10 * 86_400_000);
    d.setUTCFullYear(d.getUTCFullYear() - 3);
    r[0].date = d.toISOString().slice(0, 10);
    const jbl = r[0].lines.find((l: { productName?: string }) => /JBL Tune/.test(l.productName ?? ""));
    jbl.extraWarranty = { years: 1, source: "receipt" };
    localStorage.setItem("receipts", JSON.stringify(r));
  });
  await page.goto("/warranties");
  const rows = page.locator("#expiring-soon").getByTestId("expiring-soon-item");
  // The laptop's own guarantee is 3 years, so it ends in 10 days as well.
  await expect(rows).toHaveCount(2);
  const jbl = rows.filter({ hasText: "JBL Tune" });
  await expect(jbl).toHaveAttribute("data-kind", "guarantee");
  await expect(jbl).toContainText(/10 days left/);
  await expect(jbl).toContainText("Paid warranty");
  await expect(jbl.getByRole("progressbar")).toBeVisible();
});

test("guarantees running out soon get a time-left tag and a red bar, no !", async ({ page }) => {
  await addSample(page);
  // Bought 2 years minus 10 days ago: the 2-year guarantees end in 10 days.
  await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    const d = new Date(Date.now() + 10 * 86_400_000);
    d.setUTCFullYear(d.getUTCFullYear() - 2);
    r[0].date = d.toISOString().slice(0, 10);
    localStorage.setItem("receipts", JSON.stringify(r));
  });
  const tv = page.getByTestId("item-link").filter({ hasText: /JBL Tune/ });

  await page.goto("/library");
  await expect(tv.getByTestId("guarantee-left")).toContainText(/10 days left/);
  await expect(page.getByRole("img", { name: "Guarantee runs out soon" })).toHaveCount(0);
  // Groceries have no guarantee, so no tag.
  await expect(
    page.getByTestId("item-link").filter({ hasText: /Brown bread/ }).getByTestId("guarantee-left"),
  ).toHaveCount(0);
  await tv.click();
  await expect(
    page.locator('[data-testid=item-page]:visible [role="progressbar"] > div'),
  ).toHaveClass(/bg-red-500/);
  await page.goBack();

  // More filters → only items under a month left (none of the groceries).
  await page.getByRole("button", { name: "More filters" }).click();
  await page.getByRole("menuitemcheckbox", { name: /Warranty expiring soon/ }).click();
  await expect(page).toHaveURL(/f=expiring/);
  await expect(page.locator("#library-consumable")).toHaveCount(0);
  await expect(page.locator("#library-valuable")).toContainText("JBL");
});

test("item lists sort by date, name, price and store, both ways", async ({ page }) => {
  await addSample(page);
  // Two Decathlon branches and a company-form name, besides the Tesco sample.
  await page.evaluate(() => {
    const list = JSON.parse(localStorage.getItem("receipts")!);
    const mk = (store: string, date: string, name: string, price: number) => ({
      ...list[0],
      id: `${store}|${date}|${price}`,
      store,
      date,
      total: price,
      linesSum: price,
      lines: [{ ...list[0].lines[0], rawName: name.toUpperCase(), productName: name, productNameHu: name, unitPrice: price, lineTotal: price }],
    });
    list.push(
      mk("Decathlon Corvin negyed", "2026-11-02", "Water bottle", 1990),
      mk("DECATHLON BUDAÖRS", "2026-10-01", "Energy gel", 990),
      mk("Kisbolt Bt.", "2026-09-01", "Apples", 499),
    );
    localStorage.setItem("receipts", JSON.stringify(list));
  });

  // Category page: price, highest first, then flipped.
  await page.goto("/categories/tech?sort=price");
  const names = () =>
    page.locator("#category-items [data-testid=item-link] > span:first-child").allTextContents();
  await expect.poll(async () => (await names())[0]).toContain("Samsung");
  await page.getByRole("button", { name: /Order: Highest first/ }).click();
  await expect(page).toHaveURL(/dir=asc/);
  await expect.poll(async () => (await names())[0]).toContain("JBL");
  await page.getByLabel("Sort by").selectOption("name");
  await expect(page).toHaveURL(/sort=name/);
  await expect(page).not.toHaveURL(/dir=/);
  await expect.poll(names).toEqual([
    "JBL Tune headphones",
    'Lenovo IdeaPad 5 15" laptop',
    'Samsung 65" QLED TV',
  ]);

  // Stores sort by brand: both Decathlons are "Decathlon", the Bt. is dropped.
  await page.goto("/library?f=receipts&sort=store");
  const stores = page.locator("#library-receipts li a > span:first-child > span:first-child");
  await expect(stores).toHaveText(["Decathlon", "Decathlon", "Kisbolt", "Tesco"]);
});

test("More filters: a multi-select menu with categories at the bottom", async ({ page }) => {
  await addSample(page);
  await page.goto("/library");
  const open = page.getByRole("button", { name: "More filters" });
  await open.click();
  // The button now says it closes the menu.
  await expect(page.getByRole("button", { name: "Close filters" })).toBeVisible();
  const menu = page.getByRole("menu");

  // "Expiring soon", "Price watched", "Recalled", "Used" and "Returnable" first, then 4 consumable,
  // 7 valuable and 1 services & fees category, with a line above each group,
  // running the full width of the menu.
  const items = menu.getByRole("menuitemcheckbox");
  await expect(items).toHaveCount(17);
  await expect(items.nth(0)).toContainText("Warranty expiring soon");
  await expect(items.nth(1)).toContainText("Price watched");
  await expect(items.nth(2)).toContainText("Recalled");
  await expect(items.nth(3)).toContainText("Used");
  await expect(items.nth(4)).toContainText("Returnable");
  const lines = menu.getByRole("separator");
  await expect(lines).toHaveCount(3);
  const m = (await menu.boundingBox())!;
  for (const box of await lines.evaluateAll((ls) =>
    ls.map((l) => {
      const r = l.getBoundingClientRect();
      return { x: r.x, w: r.width };
    }),
  )) {
    expect(box.w).toBeGreaterThan(m.width - 4); // edge to edge (minus the 1px border)
    expect(Math.abs(box.x - m.x)).toBeLessThan(3);
  }
  // The lines sit before the first consumable, valuable and services category.
  const order = await menu.locator("li").evaluateAll((ls) =>
    ls.map((l) => (l.getAttribute("role") === "separator" ? "|" : "x")).join(""),
  );
  expect(order).toBe("xxxxx|xxxx|xxxxxxx|x");

  // Pick two categories (OR), the menu stays open and the choice shows as chips.
  await menu.getByRole("menuitemcheckbox", { name: /Fashion/ }).click();
  await menu.getByRole("menuitemcheckbox", { name: /Electronics/ }).click();
  await expect(menu).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove filter: Fashion" })).toBeVisible();
  await expect(page).toHaveURL(/f=cat%3Afashion/);
  await expect(page).toHaveURL(/f=cat%3Atech/);
  const valuables = page.locator("#library-valuable");
  await expect(valuables).toContainText("4 items"); // 3 electronics + 1 sneakers
  await expect(page.locator("#library-consumable")).toHaveCount(0);

  // Starred narrows (AND): only the starred ones of those categories.
  await page.getByRole("button", { name: /Starred/, pressed: false }).click();
  await expect(valuables).toContainText("3 items");
  await expect(page.getByText(/only Starred/)).toBeVisible();
  // Reclicking removes it again.
  await page.getByRole("button", { name: /Starred/, pressed: true }).click();
  await expect(valuables).toContainText("4 items");

  // A group chip adds its section (OR) instead of emptying the page.
  await page.getByRole("button", { name: "Consumables" }).click();
  await expect(page.locator("#library-consumable")).toContainText("5 items");
  await expect(valuables).toContainText("4 items");

  // Clicking outside the menu (here the chip) closed it; remove a chip with its ×.
  await expect(menu).toHaveCount(0);
  await expect(open).toBeVisible();
  await page.getByRole("button", { name: "Remove filter: Fashion" }).click();
  await expect(valuables).toContainText("3 items");
  // All clears everything.
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page).not.toHaveURL(/f=/);
  await expect(page.locator("#library-consumable")).toContainText("5 items");

  // The menu's own button, Escape and an outside click all close it.
  await open.click();
  await page.getByRole("button", { name: "Close filters" }).click();
  await expect(menu).toHaveCount(0);
  await open.click();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await open.click();
  await page.getByPlaceholder("Search products or stores…").click();
  await expect(menu).toHaveCount(0);
});

test("filters in the address bar: old links work, junk and floods are ignored", async ({ page }) => {
  await addSample(page);
  await page.goto("/library?f=starred");
  await expect(page.getByRole("button", { name: /Starred/, pressed: true })).toBeVisible();
  const flood = Array.from({ length: 200 }, (_, i) => `f=cat%3Anope${i}`).join("&");
  await page.goto(`/library?f=valuable&f=%3Cscript%3E&${flood}`);
  await expect(page.getByRole("button", { name: "Valuables", pressed: true })).toBeVisible();
  await expect(page.locator("#library-valuable")).toBeVisible();
  await expect(page.locator("#library-consumable")).toHaveCount(0);
});

test("receipts are starred themselves, with their own auto-star", async ({ page }) => {
  await addSample(page); // 782,956 Ft: over the 75,000 Ft receipt limit
  // A second, small receipt (60,000 Ft) holding one auto-starred item.
  await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    const small = {
      ...r[0],
      id: "Kisbolt|2026-11-01|60000",
      store: "Kisbolt",
      date: "2026-11-01",
      total: 60000,
      lines: r[0].lines.slice(0, 1),
    };
    localStorage.setItem("receipts", JSON.stringify([r[0], small]));
  });

  await page.goto("/library?f=receipts&f=starred");
  const receipts = page.locator("#library-receipts");
  await expect(receipts.getByRole("link", { name: /Tesco|Kisbolt|MediaMarkt/ })).toHaveCount(1);
  await expect(receipts.getByText("Kisbolt")).toHaveCount(0);

  // Star the small one by hand: now both are starred receipts.
  await page.goto("/receipts");
  await page.getByRole("button", { name: "Star receipt" }).first().click();
  await page.goto("/library?f=receipts&f=starred");
  await expect(receipts.getByText("Kisbolt")).toBeVisible();

  // Auto-star off: only the manual star is left.
  await page.goto("/settings");
  await page.getByLabel(/Star receipts automatically/).uncheck();
  await page.goto("/library?f=receipts&f=starred");
  await expect(receipts.getByRole("link")).toHaveCount(1);
  await expect(receipts.getByText("Kisbolt")).toBeVisible();
});

test("active and expired warranties page on their own; sidebar lists categories only", async ({
  page,
}) => {
  await addSample(page);
  const slug = await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    const jbl = r[0].lines.find((l: { productName: string }) => l.productName.includes("JBL"));
    const lines = Array.from({ length: 12 }, () => jbl);
    const old = { ...r[0], id: "Old|2018-01-01|1", date: "2018-01-01", total: 1, lines };
    const fresh = { ...r[0], date: new Date().toISOString().slice(0, 10), lines };
    localStorage.setItem("receipts", JSON.stringify([fresh, old]));
    return jbl.category as string;
  });

  await page.goto(`/warranties/${slug}`);
  const active = page.locator("#warranty-active");
  const expired = page.locator("#warranty-expired");
  await expect(active.getByLabel("Per page")).toHaveCount(1);
  await expect(expired.getByLabel("Per page")).toHaveCount(1);
  await active.getByRole("button", { name: "Next page" }).click();
  await expect(active.getByText("11–12 of 12")).toBeVisible();
  await expect(expired.getByText("1–10 of 12")).toBeVisible();

  const nav = page.locator("aside, nav").first();
  await expect(nav.getByText("Active", { exact: true })).toHaveCount(0);
  await expect(nav.getByText("Expired", { exact: true })).toHaveCount(0);
});

test("items whose guarantee runs out soon can be starred automatically", async ({ page }) => {
  await addSample(page);
  await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("receipts")!);
    const d = new Date(Date.now() + 10 * 86_400_000);
    d.setUTCFullYear(d.getUTCFullYear() - 2); // 2-year guarantees end in 10 days
    r[0].date = d.toISOString().slice(0, 10);
    localStorage.setItem("receipts", JSON.stringify(r));
  });
  await page.goto("/settings");
  await page.getByLabel("Star items automatically from this amount").uncheck();
  await page.goto("/library");
  const jbl = page.locator("li", {
    has: page.getByTestId("item-link").filter({ hasText: /JBL Tune/ }),
  });
  await expect(jbl.getByRole("button", { name: "Star item" })).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel(/guarantee runs out within a month/).check();
  await page.goto("/library");
  await expect(jbl.getByRole("button", { name: "Unstar item" })).toBeVisible();
  await jbl.getByTestId("item-link").click();
  // An "Auto-starred" tag in the banner, with the reason on hover.
  await expect(
    page.getByTestId("item-banner").getByText("Auto-starred", { exact: true }),
  ).toHaveAttribute("title", "Starred automatically: its guarantee runs out soon");
});

test("a new auto-star amount stars again what was unstarred by hand", async ({ page }) => {
  await addSample(page);
  await page.goto("/library");
  const row = (name: RegExp) =>
    page.locator("li", { has: page.getByTestId("item-link").filter({ hasText: name }) });
  const tv = row(/Samsung/);
  await tv.getByRole("button", { name: "Unstar item" }).click();
  await expect(tv.getByRole("button", { name: "Star item" })).toBeVisible();

  // Same amount typed again: nothing changes.
  await page.goto("/settings");
  const amount = page
    .locator("section", { has: page.getByLabel("Star items automatically from this amount") })
    .locator('input[type="number"]');
  await amount.fill("50000");
  await amount.press("Enter");
  await page.goto("/library");
  await expect(tv.getByRole("button", { name: "Star item" })).toBeVisible();

  // A different amount that the TV still meets starts afresh.
  await page.goto("/settings");
  await amount.fill("100000");
  await amount.press("Enter");
  await page.goto("/library");
  await expect(tv.getByRole("button", { name: "Unstar item" })).toBeVisible();
});

test("with no receipts, Receipts, Items, Warranties and Recalls show the same centred card", async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/receipts", "/library", "/warranties", "/recalls"]) {
      await page.goto(path);
      const card = page.getByTestId("empty-receipts");
      await expect(card, path).toBeVisible();
      await expect(card).toContainText("No receipts yet");
      await expect(card).toHaveCSS("text-align", "center");
      await expect(card).toHaveClass(/bg-cell/);
      await expect(card.getByRole("link", { name: "Scan a receipt" })).toBeVisible();
      await expect(page.getByText("Try the sample receipt")).toHaveCount(0);
      // Nothing to search, filter or sort, and no help banner on Warranties.
      await expect(page.getByRole("searchbox")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "More filters" })).toHaveCount(0);
      await expect(page.getByText("Sort", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Something broke, or want to return something?")).toHaveCount(0);
      // The button sits in the middle of the card.
      const c = (await card.boundingBox())!;
      const b = (await card.getByRole("link").boundingBox())!;
      expect(Math.abs(b.x + b.width / 2 - (c.x + c.width / 2))).toBeLessThan(2);
    }
  }
});

test("on a phone with no receipts the menu's group names are plain headings", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: /menu/i }).first().click();
  await expect(page.getByTestId("sheet-heading")).toHaveCount(3);
  await expect(page.locator("#nav-sheet").getByRole("link", { name: /^Consumables$|^Valuables$|^Services & fees$/ })).toHaveCount(0);
  // The categories under them still open their pages.
  await expect(page.locator("#nav-sheet").getByRole("link", { name: "Groceries" })).toBeVisible();

  await addSample(page);
  await page.getByRole("button", { name: /menu/i }).first().click();
  await expect(page.getByTestId("sheet-heading")).toHaveCount(0);
  await expect(page.locator("#nav-sheet").getByRole("link", { name: "Valuables", exact: true })).toBeVisible();
});

test("a Valuables category page has no Hungarian guarantee rules text", async ({ page }) => {
  await page.goto("/categories/tech");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("mandatory warranty");
  await expect(page.locator("main")).not.toContainText("legal guarantee");
});

test("Warranties with receipts but nothing under guarantee shows its own empty card", async ({ page }) => {
  await page.evaluate(() => {
    const line = {
      rawName: "MIZO TEJFOL 20% 330G", productName: "Mizo sour cream 20% 330 g", productNameHu: "Mizo tejföl 20% 330 g",
      quantity: 1, unitPrice: 549, lineTotal: 549, category: "groceries", guaranteeEnds: null,
    };
    const r = {
      id: "SPAR Budapest|2026-12-01|549", savedAt: new Date().toISOString(), store: "SPAR Budapest", date: "2026-12-01",
      currency: "HUF", total: 549, lines: [line], linesSum: 549, sumMatches: true, source: "gemini",
    };
    localStorage.setItem("receipts", JSON.stringify([r]));
  });
  await page.goto("/warranties");
  const card = page.getByTestId("empty-receipts");
  await expect(card).toContainText("No items under guarantee yet");
  await expect(card).toHaveCSS("text-align", "center");
});

test("the Used filter shows only items marked as used", async ({ page }) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: /Use a sample receipt/ }).click();
  await page.getByRole("region", { name: "Choose sample receipts" }).getByRole("button", { name: /Belvárosi Áruház Budapest/ }).click();
  await page.getByRole("button", { name: "Add 1 to check" }).click();
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  await page.goto("/library?f=used");
  const links = page.getByTestId("item-link");
  await expect(links).toHaveCount(1);
  await expect(links.first()).toContainText(/hair dryer/i);
});
