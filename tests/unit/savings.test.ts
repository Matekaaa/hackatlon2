// F5 savings maths on small made-up price rows (synthetic: not Árfigyelő data).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildReport,
  bigNumber,
  netPaid,
  priceCheckOf,
  yearly,
  type Prices,
  type ReceiptIn,
} from "../../src/lib/savings/report.ts";
import type { LineMatch } from "../../src/lib/match/types.ts";
import type { PriceRow } from "../../src/lib/savings/types.ts";

const row = (ean: string, chain: string, minPrice: number, o: Partial<PriceRow> = {}): PriceRow => ({
  ean, name: `P${ean}`, chain, minPrice, minUnitPrice: o.minUnitPrice ?? minPrice, unit: "db",
  categoryId: "c1", packQty: 1, ...o,
});
const prices = (rows: PriceRow[], tracked = ["Tesco", "Spar", "Lidl", "Aldi"]): Prices => ({
  rows: (ean) => rows.filter((r) => r.ean === ean),
  swaps: (cat, ex, unit, max) =>
    rows.filter((r) => r.categoryId === cat && r.ean !== ex && r.unit === unit && (r.minUnitPrice ?? 0) <= max),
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

test("same product cheaper elsewhere: saving is paid minus the cheapest", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const r = buildReport(rec([L("A", 649, m("1"))]), p);
  assert.equal(r.overpaid, 200);
  assert.equal(r.lines[0].cheapest?.chain, "Spar");
  assert.equal(r.state, "ok");
  assert.deepEqual(r.cheaperAt, ["Spar"]);
  assert.equal(r.percent, 200 / 649);
});

test("own chain is the cheapest: 0 and 'cheapest already'", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 700)]);
  const r = buildReport(rec([L("A", 600, m("1"))]), p);
  assert.equal(r.overpaid, 0);
  assert.equal(r.lines[0].cheapestAlready, true);
  assert.equal(r.state, "allCheapest");
});

test("only one chain lists it: not compared, no priceCheck", () => {
  const r = buildReport(rec([L("A", 600, m("1"))]), prices([row("1", "Tesco", 600)]));
  assert.equal(r.lines[0].status, "single");
  assert.equal(r.lines[0].onlyAt, "Tesco");
  assert.equal(r.compared, 0);
  assert.equal(priceCheckOf(r), null);
  assert.equal(r.state, "nothing");
});

test("paid less than every listed price: 0, good price, never negative", () => {
  const p = prices([row("1", "Spar", 700), row("1", "Lidl", 650)]);
  const r = buildReport(rec([L("A", 500, m("1"))]), p);
  assert.equal(r.lines[0].saving, 0);
  assert.equal(r.lines[0].goodPrice, true);
  assert.equal(r.overpaid, 0);
});

test("weighed line compares by unit price", () => {
  const p = prices([
    row("1", "Tesco", 1299, { minUnitPrice: 1299, unit: "kg" }),
    row("1", "Spar", 1000, { minUnitPrice: 999, unit: "kg" }),
  ]);
  // 0.734 kg paid 947: at 999 /kg it would be 733.27 -> 213.73 -> 214
  const r = buildReport(rec([L("VERNARANCS", 947, m("1"), 0.734)]), p);
  assert.equal(r.lines[0].weighed, true);
  assert.equal(r.lines[0].saving, 214);
  assert.equal(r.lines[0].cheapest?.byUnit, true);
});

test("multi-buy: quantity multiplies the cheapest price", () => {
  const p = prices([row("1", "Tesco", 400), row("1", "Spar", 300)]);
  const r = buildReport(rec([L("A", 798, m("1"), 2)]), p); // 2 x 399
  assert.equal(r.overpaid, 798 - 600);
});

test("a discount line is netted off the product line above", () => {
  const lines = [L("A", 649, m("1")), L("KEDVEZMENY", -100, null)];
  assert.deepEqual(netPaid(lines).paid, [549, 0]);
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const r = buildReport(rec(lines), p);
  assert.equal(r.lines[0].paid, 549);
  assert.equal(r.overpaid, 100);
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
  assert.equal(r.grocery, 1);
  assert.equal(r.lines.length, 1);
});

test("an unsure match is not counted; confirmed under the threshold is", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const unsure = buildReport(rec([L("A", 649, m("1", 0.4))]), p);
  assert.equal(unsure.unsure, 1);
  assert.equal(unsure.overpaid, 0);
  assert.equal(unsure.state, "unsureOnly");
  const ok = buildReport(rec([L("A", 649, m("1", 0.4, { confirmed: true }))]), p);
  assert.equal(ok.overpaid, 200);
});

test("lines with no Árfigyelő product are counted as not listed", () => {
  const r = buildReport(rec([L("COORS", 480, m(null, 0))]), prices([]));
  assert.equal(r.notListed, 1);
  assert.equal(r.state, "nothing");
});

test("swap rules: 10% cheaper per unit, pack 0.5x to 2x, kept out of the headline", () => {
  // bought 500 g (0.5 kg) for 900 -> 1800 per kg
  const rows = [
    row("1", "Tesco", 900, { minUnitPrice: 1800, unit: "kg", packQty: 0.5 }),
    row("1", "Spar", 900, { minUnitPrice: 1800, unit: "kg", packQty: 0.5 }),
    row("2", "Spar", 600, { minUnitPrice: 1200, unit: "kg", packQty: 0.5 }), // ok: saves (1800-1200)*0.5 = 300
    row("3", "Lidl", 800, { minUnitPrice: 1700, unit: "kg", packQty: 0.5 }), // only 5.6% cheaper
    row("4", "Lidl", 5000, { minUnitPrice: 500, unit: "kg", packQty: 10 }), // 20x pack
    row("5", "Lidl", 100, { minUnitPrice: 1000, unit: "kg", packQty: 0.1 }), // 0.2x pack
  ];
  const r = buildReport(rec([L("A", 900, m("1"))]), prices(rows));
  assert.deepEqual(r.lines[0].swaps.map((s) => [s.ean, s.saving]), [["2", 300]]);
  assert.equal(r.overpaid, 0);
  assert.equal(r.swapSaving, 300);
  assert.equal(bigNumber(r, false), 0);
  assert.equal(bigNumber(r, true), 300);
});

test("swap saving is not added on a line that already has a same-product saving", () => {
  const rows = [
    row("1", "Tesco", 900, { minUnitPrice: 1800, unit: "kg", packQty: 0.5 }),
    row("1", "Spar", 700, { minUnitPrice: 1400, unit: "kg", packQty: 0.5 }),
    row("2", "Spar", 600, { minUnitPrice: 1200, unit: "kg", packQty: 0.5 }),
  ];
  const r = buildReport(rec([L("A", 900, m("1"))]), prices(rows));
  assert.equal(r.overpaid, 200);
  assert.equal(r.swapSaving, 0);
  assert.equal(r.lines[0].swaps.length, 1);
});

test("chain filter limits the comparison and the swaps", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449), row("1", "Lidl", 500)]);
  const all = buildReport(rec([L("A", 649, m("1"))]), p);
  assert.equal(all.lines[0].cheapest?.chain, "Spar");
  const onlyLidl = buildReport(rec([L("A", 649, m("1"))]), p, { chains: ["Lidl"] });
  assert.equal(onlyLidl.lines[0].cheapest?.chain, "Lidl");
  assert.equal(onlyLidl.overpaid, 149);
});

test("percent is on the compared lines only", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 500), row("2", "Tesco", 100)]);
  const r = buildReport(rec([L("A", 600, m("1")), L("B", 9400, m("2"))]), p);
  assert.equal(r.compared, 1);
  assert.equal(r.comparedPaid, 600);
  assert.equal(r.percent, 100 / 600);
});

test("non-HUF receipts are not checked", () => {
  const r = buildReport(rec([L("A", 5, m("1"))], { currency: "EUR" }), prices([row("1", "Tesco", 1)]));
  assert.equal(r.state, "foreignCurrency");
  assert.equal(priceCheckOf(r), null);
});

test("an older receipt with no match field gives noMatches", () => {
  const r = buildReport(rec([L("A", 600, undefined)]), prices([]));
  assert.equal(r.state, "noMatches");
  assert.equal(r.grocery, 0);
});

test("a receipt much older than the data is flagged", () => {
  const p = prices([row("1", "Tesco", 600), row("1", "Spar", 449)]);
  const r = buildReport(rec([L("A", 649, m("1"))], { date: "2026-01-10" }), p, { dataDate: "2026-12-05" });
  assert.ok(r.staleDays > 300);
  const fresh = buildReport(rec([L("A", 649, m("1"))], { date: "2026-11-20" }), p, { dataDate: "2026-12-05" });
  assert.equal(fresh.staleDays, 0);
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
