// F5b: equivalent products. Synthetic price rows (not Árfigyelő data).
import { test } from "node:test";
import assert from "node:assert/strict";
import { boughtQty, brandLock, categoryOf, pricedByChain } from "../../src/lib/savings/equivalents.ts";
import { buildReport, type Prices, type ReceiptIn } from "../../src/lib/savings/report.ts";
import type { LineMatch } from "../../src/lib/match/types.ts";
import type { PriceRow, WebPrice } from "../../src/lib/savings/types.ts";

const row = (ean: string, chain: string, name: string, unitPrice: number, o: Partial<PriceRow> = {}): PriceRow => ({
  ean, name, chain, minPrice: unitPrice * (o.packQty ?? 1), minUnitPrice: unitPrice, unit: "l",
  categoryId: "milk", categoryName: "Pasztőrözött ESL tej, 2,8% zsírtart.", packQty: 1, ...o,
});
const prices = (rows: PriceRow[]): Prices => ({
  rows: (ean) => rows.filter((r) => r.ean === ean),
  categoryRows: (id) => rows.filter((r) => r.categoryId === id),
  isTracked: () => true,
});
const m = (o: Partial<LineMatch> = {}): LineMatch => ({
  ean: null, confidence: 0, method: "fuzzy", storeTracked: true, candidates: [], ...o,
});
const rec = (lines: ReceiptIn["lines"]): ReceiptIn => ({ store: "Tesco", date: "2026-12-01", currency: "HUF", lines });

test("category of a line: trusted product, agreement of the candidates, or none", () => {
  const c = (id: string | null, score = 0.8) => ({ categoryId: id, categoryName: id, score });
  assert.equal(categoryOf(c("a"), [])?.id, "a");
  assert.equal(categoryOf(undefined, [c("a"), c("a"), c("a"), c("b"), c("c")])?.id, "a"); // 3 of 5
  assert.equal(categoryOf(undefined, [c("a"), c("a"), c("b"), c("c"), c("d")]), null); // 2 of 5
  assert.equal(categoryOf(undefined, [c("a"), c("a"), c("b")])?.id, "a"); // 2 of 3
  assert.equal(categoryOf(undefined, [c("a"), c("b")]), null);
  assert.equal(categoryOf(undefined, [c("a", 0.1), c("a", 0.1), c("a", 0.1)]), null); // weak top hit
  assert.ok((categoryOf(undefined, [c("a"), c("a"), c("a"), c("b"), c("c")])?.confidence ?? 0) >= 0.7);
});

test("brand lock: own brands and plain produce are free, famous brands are locked", () => {
  assert.equal(brandLock("TS tej 2,8% 1 l", "Tej").locked, false);
  assert.equal(brandLock("S-Budget tej", "Tej").locked, false);
  assert.equal(brandLock("Milbona joghurt", "Joghurt").locked, false);
  assert.equal(brandLock("Paradicsom 1 kg", "Paradicsom").locked, false);
  assert.equal(brandLock("Bio tej", "Tej").locked, false);
  assert.deepEqual(brandLock("Coca-Cola 0,5 l", "Szénsavas üdítő"), { locked: true, brand: "coca" });
  assert.deepEqual(brandLock("Mizo tejföl 20%", "Tejföl 20% zsírtart."), { locked: true, brand: "mizo" });
  assert.equal(brandLock("Valami Ismeretlen 1 kg", null).locked, true); // unsure: locked
});

test("quantity: pack times count, weighed by weight, units never mixed", () => {
  assert.deepEqual(boughtQty(["TS TEJ 2,8% 1L"], 2, false), { amount: 2, unit: "l" });
  assert.deepEqual(boughtQty(["KENYER 500G"], 1, false), { amount: 0.5, unit: "kg" });
  assert.deepEqual(boughtQty(["VERNARANCS"], 0.734, true, "kg"), { amount: 0.734, unit: "kg" });
  assert.equal(boughtQty(["BARNA KENYER"], 1, false), null);
});

const base = { quantity: 1, weighed: false, locked: false, brand: null, bio: false, allow: (c: string) => c !== "Tesco" };

test("own-brand milk is priced with another chain's milk of the same category", () => {
  const catRows = [
    row("1", "Tesco", "TS tej 2,8% 1 l", 400),
    row("2", "Spar", "Spar tej 2,8% 1 l", 350),
    row("3", "Spar", "Mizo tej 2,8% 1 l", 420),
    row("4", "Lidl", "Pilos tej 2,8% 1 l", 300),
  ];
  const out = pricedByChain({ ...base, sameRows: [], catRows, qty: { amount: 1, unit: "l" } });
  assert.equal(out.get("Spar")?.cost, 350);
  assert.equal(out.get("Spar")?.kind, "equivalent");
  assert.equal(out.get("Lidl")?.cost, 300);
  assert.equal(out.has("Tesco"), false); // own chain
});

test("a famous brand only stands in for itself: Coke is never replaced by Pepsi", () => {
  const catRows = [
    row("1", "Spar", "Pepsi 1 l", 200, { categoryId: "cola" }),
    row("2", "Spar", "Coca-Cola 1 l", 450, { categoryId: "cola" }),
    row("3", "Lidl", "Pepsi 1 l", 180, { categoryId: "cola" }),
  ];
  const out = pricedByChain({ ...base, sameRows: [], catRows, qty: { amount: 1, unit: "l" }, locked: true, brand: "coca" });
  assert.equal(out.get("Spar")?.cost, 450);
  assert.equal(out.has("Lidl"), false);
});

test("quantity scaling: unit price times the quantity bought, any pack size", () => {
  const catRows = [row("1", "Spar", "Paradicsom 1 kg", 1000, { unit: "kg", packQty: 1, categoryId: "t", categoryName: "Paradicsom" })];
  const out = pricedByChain({ ...base, sameRows: [], catRows, qty: { amount: 0.5, unit: "kg" } });
  assert.equal(out.get("Spar")?.cost, 500);
});

test("g and ml are never mixed: a litre line is not priced with a kilo row", () => {
  const catRows = [row("1", "Spar", "X", 100, { unit: "kg" })];
  const out = pricedByChain({ ...base, sameRows: [], catRows, qty: { amount: 1, unit: "l" } });
  assert.equal(out.size, 0);
});

test("bio only with bio, plain only with plain", () => {
  const catRows = [row("1", "Spar", "Bio tej 1 l", 300), row("2", "Spar", "Tej 1 l", 400)];
  assert.equal(pricedByChain({ ...base, sameRows: [], catRows, qty: { amount: 1, unit: "l" } }).get("Spar")?.cost, 400);
  assert.equal(pricedByChain({ ...base, bio: true, sameRows: [], catRows, qty: { amount: 1, unit: "l" } }).get("Spar")?.cost, 300);
});

test("the exact product wins a tie; a cheaper equivalent wins otherwise", () => {
  const same = [row("9", "Spar", "Mizo tej 2,8% 1 l", 400, { packQty: 1 })];
  const catTie = [...same, row("8", "Spar", "Spar tej 2,8% 1 l", 400)];
  const tie = pricedByChain({ ...base, sameRows: same, catRows: catTie, qty: { amount: 1, unit: "l" } });
  assert.equal(tie.get("Spar")?.kind, "same");
  const catCheaper = [...same, row("8", "Spar", "Spar tej 2,8% 1 l", 350)];
  const cheaper = pricedByChain({ ...base, sameRows: same, catRows: catCheaper, qty: { amount: 1, unit: "l" } });
  assert.equal(cheaper.get("Spar")?.kind, "equivalent");
  assert.equal(cheaper.get("Spar")?.cost, 350);
});

test("report: an unsure EAN with a sure category is priced with equivalents", () => {
  const rows = [
    row("1", "Tesco", "TS tej 2,8% 1 l", 400),
    row("2", "Spar", "Spar tej 2,8% 1 l", 300),
    row("5", "Spar", "Spar tej 1,5% 1 l", 100, { categoryId: "milk15", categoryName: "Tej 1,5%" }), // other category: never used
  ];
  const line = { rawName: "TS TEJ 2,8% 1L", productNameHu: "Tesco tej 2,8% 1 l", lineTotal: 400, quantity: 1,
    match: m({ ean: "1", confidence: 0.4, categoryId: "milk", categoryName: "Pasztőrözött ESL tej, 2,8% zsírtart.", categoryConfidence: 0.82 }) };
  const r = buildReport(rec([line]), prices(rows));
  assert.equal(r.state, "ok");
  assert.equal(r.best?.chain, "Spar");
  assert.equal(r.best?.saving, 100);
  assert.equal(r.best?.equivalentLines, 1);
  assert.equal(r.best?.items[0].kind, "equivalent");
});

test("report: a dearer equivalent lowers the basket total", () => {
  const rows = [
    row("2", "Spar", "Spar tej 2,8% 1 l", 300),
    row("6", "Spar", "Spar tej 3,5% 1 l", 900, { categoryId: "milk35", categoryName: "Tej 3,5%" }),
  ];
  const a = { rawName: "TS TEJ 2,8% 1L", lineTotal: 400, quantity: 1, match: m({ categoryId: "milk", categoryName: "Tej 2,8%", categoryConfidence: 0.9 }) };
  const b = { rawName: "TS TEJ 3,5% 1L", lineTotal: 400, quantity: 1, match: m({ categoryId: "milk35", categoryName: "Tej 3,5%", categoryConfidence: 0.9 }) };
  const r = buildReport(rec([a, b]), prices(rows));
  assert.equal(r.best?.saving, 800 - 1200);
  assert.equal(r.state, "allCheapest");
});

test("report: a category match below 0.7 is not used", () => {
  const rows = [row("2", "Spar", "Spar tej 2,8% 1 l", 300)];
  const a = { rawName: "TS TEJ 2,8% 1L", lineTotal: 400, quantity: 1, match: m({ categoryId: "milk", categoryConfidence: 0.5 }) };
  assert.equal(buildReport(rec([a]), prices(rows)).best, null);
});

test("report: web prices price lines with no Árfigyelő match, labelled as web", () => {
  const a = { rawName: "PIRITOTT HAGYMA 100G", productNameHu: "Pirított hagyma 100 g", lineTotal: 500, quantity: 1, match: m() };
  const web: WebPrice[] = [
    { index: 0, rawName: a.rawName, chain: "Kifli.hu", name: "Pirított hagyma 100 g", price: 399, unit: "kg", packQty: 0.1, unitPrice: 3990, url: "https://www.kifli.hu/x", fetchedAt: "2026-12-05T10:00:00Z" },
    { index: 0, rawName: a.rawName, chain: "Tesco", name: "own chain", price: 100, unit: "kg", packQty: 0.1, url: "https://x", fetchedAt: "2026-12-05T10:00:00Z" },
  ];
  const r = buildReport(rec([a]), prices([]), { web });
  assert.equal(r.best?.chain, "Kifli.hu");
  assert.equal(r.best?.saving, 101);
  assert.equal(r.best?.webLines, 1);
  assert.equal(r.best?.items[0].kind, "web");
  assert.equal(r.best?.items[0].url, "https://www.kifli.hu/x");
  assert.equal(r.webCount, 2);
});

test("report: web prices are not used for a line Árfigyelő could match", () => {
  const rows = [row("1", "Tesco", "TS tej 1 l", 400), row("1", "Spar", "TS tej 1 l", 300)];
  const a = { rawName: "TS TEJ 1L", lineTotal: 400, quantity: 1, match: m({ ean: "1", confidence: 0.9 }) };
  const web: WebPrice[] = [{ index: 0, rawName: "TS TEJ 1L", chain: "Kifli.hu", name: "x", price: 1, unit: "l", packQty: 1, url: "https://k", fetchedAt: "2026-12-05T10:00:00Z" }];
  assert.equal(buildReport(rec([a]), prices(rows), { web }).best?.chain, "Spar");
});
