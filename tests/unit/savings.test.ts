// F5 savings maths on small made-up price rows (synthetic: not Árfigyelő data).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildReport,
  netPaid,
  priceCheckOf,
  yearly,
  type Prices,
  type ReceiptIn,
} from "../../src/lib/savings/report.ts";
import type { LineMatch } from "../../src/lib/match/types.ts";
import type { PriceRow } from "../../src/lib/savings/types.ts";

const row = (ean: string, chain: string, minPrice: number, o: Partial<PriceRow> = {}): PriceRow => ({
  ean, name: `P${ean}`, chain, minPrice, minUnitPrice: o.minUnitPrice ?? minPrice, unit: "db", ...o,
});
const prices = (rows: PriceRow[], tracked = ["Tesco", "Spar", "Lidl", "Aldi"]): Prices => ({
  rows: (ean) => rows.filter((r) => r.ean === ean),
  categoryRows: (id) => rows.filter((r) => r.categoryId === id),
  isTracked: (c) => tracked.includes(c),
});
const m = (ean: string | null, confidence = 0.9, o: Partial<LineMatch> = {}): LineMatch => ({
  ean, confidence, method: "ai", storeTracked: true, candidates: [], packSize: "500 g", ...o,
});
const rec = (lines: ReceiptIn["lines"], o: Partial<ReceiptIn> = {}): ReceiptIn => ({
  store: "Tesco Hipermarket", date: "2026-12-01", currency: "HUF", lines, ...o,
});
const L = (rawName: string, lineTotal: number, match: LineMatch | null | undefined, quantity = 1) => ({
  rawName, lineTotal, quantity, match,
});

test("one retailer for the whole basket: the cheapest total, not item by item", () => {
  // Paid at Tesco: A 649, B 1000. Spar: A 449, B 1100 (dearer). Lidl: A 500, B 700.
  const p = prices([
    row("1", "Tesco", 649), row("1", "Spar", 449), row("1", "Lidl", 500),
    row("2", "Tesco", 1000), row("2", "Spar", 1100), row("2", "Lidl", 700),
  ]);
  const r = buildReport(rec([L("A", 649, m("1")), L("B", 1000, m("2"))]), p);
  // Spar: 1649 - 1549 = 100 (B is dearer there, which counts). Lidl: 1649 - 1200 = 449.
  assert.equal(r.state, "ok");
  assert.equal(r.best?.chain, "Lidl");
  assert.equal(r.best?.saving, 449);
  assert.equal(r.best?.cost, 1200);
  assert.equal(r.best?.paid, 1649);
  assert.equal(r.best?.lines, 2);
  assert.equal(r.best?.of, 2);
  assert.equal(r.best?.percent, 449 / 1649);
});

test("a dearer line at the competitor reduces the basket saving", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449), row("2", "Tesco", 400), row("2", "Spar", 900)]);
  const r = buildReport(rec([L("A", 600, m("1")), L("B", 400, m("2"))]), p);
  assert.equal(r.best?.saving, 600 + 400 - (449 + 900)); // -349
  assert.equal(r.state, "allCheapest");
  assert.equal(priceCheckOf(r)?.overpaid, 0); // never negative
});

test("the own chain is never the suggestion", () => {
  const p = prices([row("1", "Tesco", 100), row("1", "Spar", 500)]);
  const r = buildReport(rec([L("A", 649, m("1"))]), p);
  assert.equal(r.best?.chain, "Spar");
});

test("only lines a chain lists are compared, and the coverage is reported", () => {
  const p = prices([row("1", "Tesco", 649), row("1", "Spar", 449), row("2", "Tesco", 1000)]);
  const r = buildReport(rec([L("A", 649, m("1")), L("B", 1000, m("2"))]), p);
  assert.equal(r.best?.chain, "Spar");
  assert.equal(r.best?.paid, 649); // B is not listed at Spar, so it is left out
  assert.equal(r.best?.saving, 200);
  assert.equal(r.best?.lines, 1);
  assert.equal(r.best?.of, 2);
});

test("nothing is listed by another chain: no best, no priceCheck", () => {
  const r = buildReport(rec([L("A", 600, m("1"))]), prices([row("1", "Tesco", 600)]));
  assert.equal(r.best, null);
  assert.equal(r.state, "nothing");
  assert.equal(priceCheckOf(r), null);
});

test("weighed line compares by unit price", () => {
  const p = prices([
    row("1", "Tesco", 1299, { minUnitPrice: 1299, unit: "kg" }),
    row("1", "Spar", 1000, { minUnitPrice: 999, unit: "kg" }),
  ]);
  // 0.734 kg paid 947: at 999 /kg it would be 733.27 -> saving 214
  const r = buildReport(rec([L("VERNARANCS", 947, m("1"), 0.734)]), p);
  assert.equal(r.best?.saving, 214);
});

test("multi-buy: quantity multiplies the competitor price", () => {
  const p = prices([row("1", "Tesco", 400), row("1", "Spar", 300)]);
  const r = buildReport(rec([L("A", 798, m("1"), 2)]), p); // 2 x 399
  assert.equal(r.best?.saving, 798 - 600);
});

test("a discount line is netted off the product line above", () => {
  const lines = [L("A", 649, m("1")), L("KEDVEZMENY", -100, null)];
  assert.deepEqual(netPaid(lines).paid, [549, 0]);
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const r = buildReport(rec(lines), p);
  assert.equal(r.best?.paid, 549);
  assert.equal(r.best?.saving, 100);
});

test("a discount with no product line above stays receipt-level", () => {
  const out = netPaid([L("KEDVEZMENY", -200, null), L("A", 500, m("1"))]);
  assert.equal(out.receiptDiscount, -200);
  assert.deepEqual(out.paid, [0, 500]);
});

test("a discount under a non-grocery line does not touch groceries", () => {
  const out = netPaid([L("A", 500, m("1")), L("CABLE", 3000, null), L("KEDV", -300, null)]);
  assert.deepEqual(out.paid, [500, 3000, 0]);
  assert.equal(out.receiptDiscount, 0);
});

test("deposit and other unmatched lines are ignored", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const r = buildReport(rec([L("A", 649, m("1")), L("BETETDIJ", 50, null)]), p);
  assert.equal(r.lines.length, 1);
});

test("an unsure match is not counted; confirmed under the threshold is", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const unsure = buildReport(rec([L("A", 649, m("1", 0.4))]), p);
  assert.equal(unsure.best, null);
  assert.equal(unsure.state, "unsureOnly");
  const ok = buildReport(rec([L("A", 649, m("1", 0.4, { confirmed: true }))]), p);
  assert.equal(ok.best?.saving, 200);
});

test("lines with no Árfigyelő product are counted as not listed", () => {
  const r = buildReport(rec([L("COORS", 480, m(null, 0))]), prices([]));
  assert.equal(r.state, "nothing");
});

test("chain filter limits the competitors considered", () => {
  const p = prices([row("1", "Tesco", 649), row("1", "Spar", 449), row("1", "Lidl", 500)]);
  const all = buildReport(rec([L("A", 649, m("1"))]), p);
  assert.equal(all.best?.chain, "Spar");
  const onlyLidl = buildReport(rec([L("A", 649, m("1"))]), p, { chains: ["Lidl"] });
  assert.equal(onlyLidl.best?.chain, "Lidl");
  assert.equal(onlyLidl.best?.saving, 149);
});

test("non-HUF receipts are not checked", () => {
  const r = buildReport(rec([L("A", 5, m("1"))], { currency: "EUR" }), prices([row("1", "Tesco", 1)]));
  assert.equal(r.state, "foreignCurrency");
  assert.equal(priceCheckOf(r), null);
});

test("an older receipt with no match field gives noMatches", () => {
  const r = buildReport(rec([L("A", 600, undefined)]), prices([]));
  assert.equal(r.state, "noMatches");
  assert.equal(r.lines.length, 0);
});

test("a receipt much older than the data is flagged", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const r = buildReport(rec([L("A", 649, m("1"))], { date: "2026-01-10" }), p, { dataDate: "2026-12-05" });
  assert.ok(r.staleDays > 300);
  const fresh = buildReport(rec([L("A", 649, m("1"))], { date: "2026-11-20" }), p, { dataDate: "2026-12-05" });
  assert.equal(fresh.staleDays, 0);
});

test("a receipt over 90 days older than the data shows a saving but feeds no price check", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const old = buildReport(rec([L("A", 649, m("1"))], { date: "2026-09-05" }), p, { dataDate: "2026-12-05" }); // 91 days
  assert.ok(old.best && old.best.saving > 0);
  assert.equal(priceCheckOf(old), null);
  const edge = buildReport(rec([L("A", 649, m("1"))], { date: "2026-09-06" }), p, { dataDate: "2026-12-05" }); // 90 days
  assert.ok(priceCheckOf(edge));
  assert.ok(edge.staleDays > 0); // still compared at today's prices
});

test("yearly: weekly fallback and own-receipts mode", () => {
  const w = yearly({ date: "2026-12-01", overpaid: 2550 }, [], "2026-12-05");
  assert.deepEqual(w, { amount: 132600, basis: "weekly", receipts: 1 }); // 2550 x 52 = 132,600
  // two receipts 4 days apart: too short, weekly
  const short = yearly({ date: "2026-12-01", overpaid: 1000 }, [{ date: "2026-11-27", overpaid: 1000 }], "2026-12-05");
  assert.equal(short.basis, "weekly");
  // 3 receipts over 30 days, 3000 Ft total -> 3000 / 30 x 365 = 36,500
  const own = yearly(
    { date: "2026-12-01", overpaid: 1000 },
    [{ date: "2026-11-21", overpaid: 1000 }, { date: "2026-11-01", overpaid: 1000 }],
    "2026-12-05",
  );
  assert.deepEqual(own, { amount: 36500, basis: "own", receipts: 3 });
  // receipts older than a year are left out
  const old = yearly({ date: "2026-12-01", overpaid: 1000 }, [{ date: "2025-01-01", overpaid: 9999 }], "2026-12-05");
  assert.equal(old.basis, "weekly");
});

test("exact web offers price non-grocery lines and add up under one retailer", () => {
  const w = (index: number, rawName: string, price: number, exact = true) => ({
    index, rawName, chain: "Árukereső", name: rawName, price, url: "https://www.arukereso.hu/x/", fetchedAt: "2026-12-06T12:00:00.000Z", exact,
  });
  // A TV and headphones with no Árfigyelő match, and a grocery line.
  const r = buildReport(
    rec([L("TV", 329990, undefined), L("PHONES", 119990, undefined), L("A", 649, m("1"))], { store: "Webshop" }),
    prices([row("1", "Tesco", 649)]),
    { web: [w(0, "TV", 239900), w(1, "PHONES", 90490)] },
  );
  assert.equal(r.state, "ok");
  assert.equal(r.best?.chain, "Árukereső");
  assert.equal(r.best?.saving, 329990 - 239900 + 119990 - 90490);
  assert.equal(r.best?.webLines, 2);
  // A plain (not exact) web price still needs a grocery line to stand in for.
  const plain = buildReport(rec([L("TV", 329990, undefined)], { store: "Webshop" }), prices([]), {
    web: [w(0, "TV", 239900, false)],
  });
  assert.equal(plain.state, "noMatches");
});

test("a web price only counts on the line it was found for, after lines shift", () => {
  const w = { index: 0, rawName: "TV", chain: "Árukereső", name: "TV", price: 239900, url: "https://www.arukereso.hu/x/", fetchedAt: "2026-12-06T12:00:00.000Z", exact: true };
  // The TV line was removed: index 0 is now the headphones.
  const r = buildReport(rec([L("PHONES", 119990, undefined)], { store: "Webshop" }), prices([]), { web: [w] });
  assert.equal(r.best, null);
});

test("yearly counts consumables only; kept items are a one-off 'still on the table'", () => {
  // A TV (durable) cheaper on a web shop, milk (consumable) cheaper at Spar.
  const p = prices([row("1", "Tesco", 500), row("1", "Spar", 400)]);
  const lines = [
    { ...L("TV", 300000, undefined), category: "tech", kind: "durable" as const, unitPrice: 300000 },
    { ...L("MILK", 500, m("1")), category: "groceries", kind: "consumable" as const, unitPrice: 500 },
  ];
  const web = [{ index: 0, rawName: "TV", chain: "Árukereső", name: "TV · shop", price: 240000, url: "https://x.hu/tv", fetchedAt: "2026-12-06T12:00:00.000Z", exact: true }];
  const r = buildReport(rec(lines), p, { web });
  assert.equal(r.best?.chain, "Árukereső"); // the headline still names the biggest saving
  assert.equal(r.best?.saving, 60000);
  assert.deepEqual(r.regular, { chain: "Spar", saving: 100 });
  assert.equal(r.oneOff?.saving, 60000);
  assert.equal(r.oneOff?.items[0].chain, "Árukereső");
  const pc = priceCheckOf(r)!;
  assert.equal(pc.overpaid, 60000);
  assert.equal(pc.regular, 100);
  assert.equal(pc.oneOff, 60000);

  // Only kept items cheaper: no consumable saving, so no yearly figure.
  const r2 = buildReport(rec([lines[0]]), p, { web });
  assert.equal(r2.regular, null);
  assert.equal(r2.oneOff?.saving, 60000);
});
