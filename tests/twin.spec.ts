import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

// F6 (Consumables = used up / Valuables = digital twin, drinks that keep their
// value land in Collectibles) and F7 (the digital twin card).
// No GEMINI_API_KEY: the samples use their stored answers.

const PHOTO = path.join(__dirname, "fixtures", "photo.png");

// `allow404`: URLs whose 404 is expected (a receipt kept only in the browser
// has no server copy, and the receipt page asks for one).
function watchErrors(page: Page, allow404?: RegExp) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (allow404 && / 404 /.test(m.text()) && allow404.test(m.location().url)) return;
    errors.push(`${m.text()} ${m.location().url}`);
  });
  return errors;
}

// Open one test fixture (testSamples in src/lib/samples.ts) by its store
// name; it goes straight to review.
const FIXTURES: [RegExp, string][] = [[/Belvárosi Áruház Budapest/, "aruhaz"], [/eMAG/, "emag"], [/Tesco/, "tesco"]];
async function reviewSample(page: Page, store: RegExp) {
  const id = FIXTURES.find(([re]) => re.source === store.source)?.[1];
  if (!id) throw new Error(`No fixture for ${store}`);
  await page.goto(`/scan?sample=${id}`);
}

async function addSample(page: Page, store: RegExp) {
  await reviewSample(page, store);
  await page.getByRole("button", { name: /Add receipt|↻ Replace/ }).first().click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();
  return page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0].id as string);
}

const ITEM_PAGE = /\/categories\/[^/]+\/[^/?]+$/;

// Open an item's own page from the list on screen (or from the list the
// last item page was opened from).
async function open(page: Page, name: string | RegExp) {
  if (ITEM_PAGE.test(new URL(page.url()).pathname)) {
    await page.goBack();
  }
  // The scan page no longer lists an added receipt's items: use its page.
  if (new URL(page.url()).pathname === "/scan") {
    const id = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0].id as string);
    await page.goto(`/receipts/${encodeURIComponent(id)}`);
  }
  await page.getByTestId("item-link").filter({ hasText: name }).first().click();
  await expect(page).toHaveURL(ITEM_PAGE);
  return page.locator("[data-testid=item-page]:visible");
}

const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
};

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

test("Tesco sample: the Tokaji is a collectible twin, the laptop shows both guarantees", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/scan?sample=1&rper=40");
  const review = page.locator("#scan-queue");
  // Each line shows one category tag; tapping it opens the kind and category.
  await review.getByRole("button", { name: /Category of Tokaji/ }).click();
  const tokajiKind = review.getByRole("group", { name: /Kind of Tokaji/ });
  // Only two choices; the Tokaji is a Valuable, filed under Collectibles.
  await expect(tokajiKind.getByRole("button")).toHaveCount(2);
  await expect(tokajiKind.getByRole("button", { name: "Valuable", exact: true })).toHaveAttribute("aria-pressed", "true");
  const tokajiCat = review.getByRole("combobox", { name: /Category of Tokaji/ });
  await expect(tokajiCat).toHaveValue("collectibles");
  // Valuables offer only their own categories, Collectibles among them.
  await expect(tokajiCat.locator("option")).toHaveText([
    "Electronics & appliances", "Home, DIY & car", "Sports & outdoors", "Fashion",
    "Toys, games & media", "Collectibles", "Other valuables",
  ]);
  await review.getByRole("button", { name: /Category of .*[Mm]ilk/ }).first().click();
  const milkCat = review.getByRole("combobox", { name: /Category of .*[Mm]ilk/ }).first();
  await expect(milkCat.locator("option")).toHaveText(["Groceries", "Drugstore & health", "Pets", "Other", "Delivery, warranties & fees"]);
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  const tokaji = await open(page, /Tokaji/);
  const card = tokaji.getByTestId("twin-card");
  await expect(card.getByTestId("twin-proof")).toContainText("Proof of ownership and value");
  await expect(card.getByTestId("twin-proof")).toContainText("Vintage 2015");
  // A scanned collectible has the legal guarantee too.
  await expect(card.getByTestId("twin-guarantees")).toBeVisible();

  const laptop = (await open(page, /Lenovo/)).getByTestId("twin-card");
  await expect(laptop.getByTestId("twin-warranty")).toHaveText("Mandatory warranty (jótállás) ends 20 Dec 2026 · Ends soon");
  await expect(laptop.getByTestId("twin-legal")).toHaveText("Legal guarantee (kellékszavatosság) ends 20 Dec 2025 · Ended");
  // No IM-list or "from purchase" flavour line.
  await expect(laptop).not.toContainText("On the IM list");
  await expect(laptop).not.toContainText("from purchase");
  expect(errors).toEqual([]);
});

test("Department store sample: the HDMI cable is a twin with the legal guarantee only", async ({ page }) => {
  await addSample(page, /Belvárosi Áruház Budapest/);
  const card = (await open(page, "HDMI cable 2 m")).getByTestId("twin-card");
  await expect(card.getByTestId("twin-legal")).toHaveText("Legal guarantee (kellékszavatosság) ends 28 Nov 2028");
  await expect(card.getByTestId("twin-warranty")).toHaveCount(0);
});

test("new sample: glasses are a twin on a Warranties page, the used item gets 1 year, the cheap wine is used up", async ({ page }) => {
  const errors = watchErrors(page);
  await reviewSample(page, /Belvárosi Áruház Budapest/);
  const review = page.locator("#scan-queue");
  // No "why" line under the kind switch.
  await expect(review.getByTestId("kind-why")).toHaveCount(0);
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  const glasses = (await open(page, /Prescription glasses/)).getByTestId("twin-card");
  // Both end on the same day: one merged row.
  await expect(glasses.getByTestId("twin-both")).toHaveText("Warranty and legal guarantee end 28 Nov 2028");
  await expect(glasses.getByTestId("twin-warranty")).toHaveCount(0);
  await expect(glasses.getByTestId("twin-legal")).toHaveCount(0);

  const dryer = (await open(page, /hair dryer, used/)).getByTestId("twin-card");
  await expect(dryer.getByTestId("twin-legal")).toHaveText("Legal guarantee (kellékszavatosság) ends 28 Nov 2027");
  await expect(dryer.getByTestId("twin-warranty")).toHaveCount(0);
  await expect(dryer.getByTestId("twin-used-tag")).toHaveText("Used");

  const wine = await open(page, /Egri Bikavér/);
  await expect(wine.getByTestId("twin-card")).toHaveCount(0);

  // Twins are Valuables: glasses and thermometer move out of Drugstore.
  await page.goto("/warranties/valuables-other");
  await expect(page.locator("#warranty-active")).toContainText("Prescription glasses");
  await expect(page.locator("#warranty-active")).toContainText("Microlife digital thermometer");
  await page.goto("/warranties");
  await expect(page.locator("main a[href='/warranties/valuables-other']")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the one-tap fix makes an item a twin, and a rescan keeps it", async ({ page }) => {
  await reviewSample(page, /Belvárosi Áruház Budapest/);
  await page.locator("#scan-queue").getByRole("button", { name: /Category of Duracell/ }).click();
  const kind = page.locator("#scan-queue").getByRole("group", { name: /Kind of Duracell/ });
  await expect(kind.getByRole("button", { name: "Consumable", exact: true })).toHaveAttribute("aria-pressed", "true");
  const cat = page.locator("#scan-queue").getByRole("combobox", { name: /Category of Duracell/ });
  await expect(cat).toHaveValue("other");
  await kind.getByRole("button", { name: "Valuable", exact: true }).click();
  await expect(kind.getByRole("button", { name: "Valuable", exact: true })).toHaveAttribute("aria-pressed", "true");
  // Now a Valuable: the category moves to one of the Valuables, and can be changed.
  await expect(cat).toHaveValue("valuables-other");
  await cat.selectOption("tech");
  await page.getByRole("button", { name: /Add receipt/ }).click();
  await expect(page.getByRole("heading", { name: /^Added · / })).toBeVisible();

  await page.goto("/warranties/tech");
  await expect(page.locator("#warranty-active")).toContainText("Duracell");

  // The same receipt again: the fix survives.
  await addSample(page, /Belvárosi Áruház Budapest/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!));
  expect(saved).toHaveLength(1);
  const duracell = saved[0].lines.find((l: { rawName: string }) => l.rawName.startsWith("DURACELL"));
  expect(duracell).toMatchObject({ kind: "durable", kindEdited: true });
  await page.goto("/warranties/tech");
  await expect(page.locator("#warranty-active")).toContainText("Duracell");

  // And back from the item details.
  const li = await open(page, /Duracell/);
  await li.getByRole("button", { name: "Edit", exact: true }).click();
  await li.getByRole("group", { name: /Kind of Duracell/ }).getByRole("button", { name: "Consumable", exact: true }).click();
  // Not stored until Save; the save moves it to its new address.
  await expect(page).toHaveURL(/\/categories\/tech\//);
  await save(page);
  await expect(page).toHaveURL(/\/categories\/other\//);
  await page.goto("/warranties/tech");
  await expect(page.locator("#warranty-active")).not.toContainText("Duracell");
  // Back in Consumables, under its nearest consumable category.
  const back = await page.evaluate(() => JSON.parse(localStorage.getItem("receipts")!)[0].lines.find((l: { rawName: string }) => l.rawName.startsWith("DURACELL")));
  expect(back).toMatchObject({ kind: "consumable", category: "other" });
});

test("the collectible price: off by default; on, a new amount sorts new scans, and saved ones only if asked", async ({ page }) => {
  let id = await addSample(page, /Belvárosi Áruház Budapest/);
  const wineIsTwin = async () => {
    await page.goto(`/receipts/${encodeURIComponent(id)}`);
    const wine = await open(page, /Egri Bikavér/);
    await expect(wine.getByRole("heading", { level: 1 })).toBeVisible();
    return (await wine.getByTestId("twin-card").count()) > 0;
  };
  expect(await wineIsTwin()).toBe(false);

  await page.goto("/settings");
  const byPrice = page.getByRole("checkbox", { name: "Make bottles collectibles automatically from this price" });
  const resort = page.getByRole("checkbox", { name: "Re-sort saved items too when the amount changes" });
  const input = page.getByRole("spinbutton", { description: "Treat a bottle as a collectible from" });
  await expect(byPrice).not.toBeChecked();
  await expect(input).toBeDisabled();
  await expect(resort).toBeDisabled();
  await byPrice.check();
  await expect(input).toHaveValue("30000");
  await input.fill("2000");
  await input.press("Enter");
  // Saved receipts keep the amount they were saved under.
  expect(await wineIsTwin()).toBe(false);

  // Unless re-sorting is on.
  await page.goto("/settings");
  await resort.check();
  expect(await wineIsTwin()).toBe(true);
  await page.goto("/settings");
  await resort.uncheck();

  // A new scan uses the new amount.
  await page.request.delete("/api/receipts");
  await page.evaluate(() => localStorage.removeItem("receipts"));
  id = await addSample(page, /Belvárosi Áruház Budapest/);
  expect(await wineIsTwin()).toBe(true);

  // Off again: never by price.
  await page.goto("/settings");
  await byPrice.uncheck();
  expect(await wineIsTwin()).toBe(false);
});

test("a delivery date moves the guarantee end dates", async ({ page }) => {
  const id = await addSample(page, /Belvárosi Áruház Budapest/);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const card = (await open(page, /Prescription glasses/)).getByTestId("twin-card");
  await expect(card.getByTestId("twin-both")).toHaveText(/end 28 Nov 2028/);
  await expect(card.getByLabel("Delivery date")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await card.getByLabel("Delivery date").fill("2026-11-30");
  await expect(card.getByTestId("twin-both")).toHaveText(/end 30 Nov 2028/);
  await save(page);
  // Back to read-only, with the date as a plain row.
  await expect(card).toContainText(/Delivered\s*30 Nov 2026/);
  // The server copy has it too.
  await expect
    .poll(async () => (await (await page.request.get(`/api/receipts/${encodeURIComponent(id)}`)).json()).deliveredOn)
    .toBe("2026-11-30");
});

test("a product photo is saved, kept, removed, and deleted with its receipt", async ({ page }) => {
  const errors = watchErrors(page);
  const id = await addSample(page, /Belvárosi Áruház Budapest/);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  let card = (await open(page, /Prescription glasses/)).getByTestId("twin-card");
  await expect(card).not.toContainText("helps with insurance and warranty claims");
  await card.locator("input[type=file]").setInputFiles(PHOTO);
  const img = card.getByRole("img", { name: /Photo of Prescription glasses/ });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

  await page.reload();
  card = page.getByTestId("twin-card");
  await expect(img).toBeVisible();
  const src = (await img.getAttribute("src"))!.replace(/\?.*$/, "");
  expect((await page.request.get(src)).status()).toBe(200);

  await card.getByRole("button", { name: "Remove" }).click();
  await expect(img).toHaveCount(0);
  expect((await page.request.get(src)).status()).toBe(404);

  await card.locator("input[type=file]").setInputFiles(PHOTO);
  await expect(img).toBeVisible();
  expect((await page.request.get(src)).status()).toBe(200);
  // Only images are taken.
  const bad = await page.request.put(src, { headers: { "Content-Type": "application/pdf" }, data: "%PDF" });
  expect(bad.status()).toBe(415);
  await page.request.delete(`/api/receipts/${encodeURIComponent(id)}`);
  expect((await page.request.get(src)).status()).toBe(404);
  expect(errors).toEqual([]);
});

test("“Something wrong with it?” opens the claim assistant with the item filled in", async ({ page }) => {
  await addSample(page, /Belvárosi Áruház Budapest/);
  const card = (await open(page, /coffee machine/)).getByTestId("twin-card");
  await card.getByRole("link", { name: /Something wrong with it\?/ }).click();
  await expect(page).toHaveURL(/\/warranties\/help\?r=.+&i=1/);
  await expect(page.locator("main")).toContainText("Philips EP2231 coffee machine");

  // A collectible opens it with theft picked.
  await addSample(page, /Tesco/);
  const tokaji = (await open(page, /Tokaji/)).getByTestId("twin-card");
  await tokaji.getByRole("link", { name: /Stolen or damaged\?/ }).click();
  await expect(page).toHaveURL(/cause=theft/);
  await expect(page.locator("main")).toContainText("Tokaji");
});

test("a receipt saved before F6/F7 opens and shows an estimated guarantee", async ({ page }) => {
  const errors = watchErrors(page, /\/api\/receipts\/Old%20Shop[^/]*$/);
  await page.evaluate(() => {
    const old = {
      id: "Old Shop|2025-06-01|189990",
      savedAt: "2025-06-01T10:00:00.000Z",
      store: "Old Shop",
      date: "2025-06-01",
      currency: "HUF",
      total: 189990,
      linesSum: 189990,
      sumMatches: true,
      source: "mock",
      lines: [
        { rawName: "SAMSUNG 55 TV", productName: "Samsung 55\" TV", quantity: 1, unitPrice: 189990, lineTotal: 189990, category: "tech", guaranteeEnds: "2027-06-01" },
      ],
    };
    localStorage.setItem("receipts", JSON.stringify([old]));
  });
  await page.goto(`/receipts/${encodeURIComponent("Old Shop|2025-06-01|189990")}`);
  const card = (await open(page, /Samsung 55/)).getByTestId("twin-card");
  await expect(card.getByTestId("twin-both")).toHaveText(/end 1 Jun 2027/);
  await page.goto("/warranties/tech");
  await expect(page.locator("#warranty-active")).toContainText("Samsung 55");
  expect(errors).toEqual([]);
});

test("the twin card is in Hungarian, and fits a 375 px screen", async ({ page }) => {
  const errors = watchErrors(page);
  const id = await addSample(page, /Belvárosi Áruház Budapest/);
  await page.evaluate(() => localStorage.setItem("lang", JSON.stringify("hu")));
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const card = (await open(page, /Szemüveg/)).getByTestId("twin-card");
  await expect(card.getByTestId("twin-both")).toContainText("Jótállás és kellékszavatosság vége");
  await expect(card).not.toContainText("Az IM-listán");
  await expect(card.getByRole("link", { name: /Valami baj van vele/ })).toBeVisible();
  const whisky = (await open(page, /whisky/)).getByTestId("twin-card");
  await expect(whisky).toContainText("Tulajdon és érték igazolása");

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const c of await page.getByTestId("twin-card").all()) {
    expect(await c.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("a wine switched to Valuables gets the proof card, with vintage and age to fill in", async ({ page }) => {
  const id = await addSample(page, /Belvárosi Áruház Budapest/);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const wine = await open(page, /Egri Bikavér/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await wine.getByRole("group", { name: /Kind of/ }).getByRole("button", { name: "Valuable", exact: true }).click();
  const proof = wine.getByTestId("twin-proof");
  await expect(proof).toBeVisible();
  await proof.getByLabel("Vintage").fill("2015");
  await proof.getByLabel("Aged").fill("3");
  await save(page);
  await expect(proof).toContainText(/Vintage\s*2015/);
  await expect(proof).toContainText(/Aged\s*3 yrs/);
  // Read-only: no inputs.
  await expect(proof.getByRole("spinbutton")).toHaveCount(0);
});

test("item actions: editing shows only Delete, compact the watch and claim links, detailed all of them", async ({ page }) => {
  const id = await addSample(page, /Belvárosi Áruház Budapest/);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const item = await open(page, /thermometer/);
  const del = item.getByRole("button", { name: "Delete item" });
  const watch = item.getByRole("button", { name: /Watch price|Price watched/ });
  const claim = item.getByRole("link", { name: /Something wrong with it\?/ });
  // Detailed (this spec's default).
  await expect(del).toBeVisible();
  await expect(watch).toBeVisible();
  await expect(claim).toBeVisible();
  // Editing.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(del).toBeVisible();
  await expect(watch).toHaveCount(0);
  await expect(claim).toHaveCount(0);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  // Compact.
  await page.getByTestId("view-switch").click();
  await expect(del).toHaveCount(0);
  await expect(watch).toBeVisible();
  await expect(claim).toBeVisible();
});

test("the whisky's age can be retyped or cleared and it stays a collectible", async ({ page }) => {
  const id = await addSample(page, /Belvárosi Áruház Budapest/);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const whisky = await open(page, /whisky/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const proof = whisky.getByTestId("twin-proof");
  const age = proof.getByLabel("Aged");
  await expect(age).toHaveValue("18");
  // Typing digit by digit: the card stays while the age is under 10.
  await age.fill("");
  await age.pressSequentially("12");
  await expect(age).toHaveValue("12");
  await save(page);
  await expect(proof).toContainText(/Aged\s*12 yrs/);
  // Cleared: the "18" in the name is not read back.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await proof.getByLabel("Aged").fill("");
  await save(page);
  await expect(proof).toHaveCount(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(whisky.getByTestId("twin-proof").getByLabel("Aged")).toHaveValue("");
});

test("collectibles: scanned ones have a guarantee; a wine moved to Valuables by hand only with the setting on", async ({ page }) => {
  const id = await addSample(page, /Belvárosi Áruház Budapest/);
  await page.goto(`/receipts/${encodeURIComponent(id)}`);
  const whisky = await open(page, /whisky/);
  await expect(whisky.getByTestId("twin-guarantees")).toBeVisible();
  await expect(whisky.getByTestId("twin-proof")).toBeVisible();

  // Setting off (default): the wine gets the proof card, no guarantee block.
  let wine = await open(page, /Egri Bikavér/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await wine.getByRole("group", { name: /Kind of/ }).getByRole("button", { name: "Valuable", exact: true }).click();
  await expect(wine.getByTestId("twin-proof")).toBeVisible();
  await expect(wine.getByTestId("twin-guarantees")).toHaveCount(0);
  await expect(wine.getByTestId("item-guarantee")).toHaveCount(0);
  await save(page);
  await expect(wine.getByTestId("twin-guarantees")).toHaveCount(0);
  // Compact too.
  await page.evaluate(() => localStorage.setItem("itemView", JSON.stringify("compact")));
  await page.reload();
  await expect(wine.getByRole("heading", { level: 1 })).toContainText("Egri");
  await expect(wine.getByTestId("view-switch")).toHaveAttribute("aria-checked", "false");
  await expect(wine.getByTestId("twin-guarantees")).toHaveCount(0);
  await expect(wine.getByTestId("item-guarantee")).toHaveCount(0);

  // Setting on: the same wine shows it.
  const url = page.url();
  await page.goto("/settings");
  await page.getByLabel("Guarantee for drinks you move to Valuables").check();
  await page.goto(url);
  wine = page.locator("[data-testid=item-page]:visible");
  await expect(wine.getByTestId("twin-guarantees")).toBeVisible();
});
