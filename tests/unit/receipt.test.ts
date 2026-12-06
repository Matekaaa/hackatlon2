// A discount the printed prices already include must not be subtracted again.
import { test } from "node:test";
import assert from "node:assert/strict";
import { finishReceipt, type RawReceipt } from "../../src/lib/receipt.ts";

const l = (rawName: string, lineTotal: number) => ({
  rawName,
  productName: rawName,
  productNameHu: rawName,
  quantity: 1,
  unitPrice: lineTotal,
  lineTotal,
  category: "groceries",
});
const raw = (total: number, lines: ReturnType<typeof l>[]): RawReceipt => ({
  store: "Shop",
  date: "2026-12-01",
  currency: "HUF",
  total,
  lines,
});

test("a discount already in the prices is dropped, so the lines add up", () => {
  const r = finishReceipt(raw(8000, [l("A", 5000), l("B", 3000), l("KEDVEZMENY", -1000)]), "gemini");
  assert.equal(r.lines.length, 2);
  assert.equal(r.linesSum, 8000);
  assert.equal(r.sumMatches, true);
});

test("a discount that is not in the prices stays", () => {
  const r = finishReceipt(raw(7000, [l("A", 5000), l("B", 3000), l("KEDVEZMENY", -1000)]), "gemini");
  assert.equal(r.lines.length, 3);
  assert.equal(r.sumMatches, true);
});

test("only the double-counted discount goes when there are two", () => {
  const r = finishReceipt(raw(7500, [l("A", 5000), l("B", 3000), l("KUPON", -500), l("KEDVEZMENY", -1000)]), "gemini");
  assert.deepEqual(r.lines.map((x) => x.rawName), ["A", "B", "KUPON"]);
  assert.equal(r.sumMatches, true);
});

test("lines that really do not add up are left alone", () => {
  const r = finishReceipt(raw(9999, [l("A", 5000), l("KEDVEZMENY", -1000)]), "gemini");
  assert.equal(r.lines.length, 2);
  assert.equal(r.sumMatches, false);
});

// ---- Sum and date checks ----
import { oddLines, sumsMatch, todayBudapest } from "../../src/lib/receipt.ts";
import { setDraftDate } from "../../src/lib/draft.ts";

test("sums match within 2 Ft in HUF and 0.02 elsewhere", () => {
  assert.equal(sumsMatch(17259, 17259, "HUF"), true);
  assert.equal(sumsMatch(17261, 17259, "HUF"), true); // cash rounding
  assert.equal(sumsMatch(17269, 17259, "HUF"), false); // was within 1 %
  assert.equal(sumsMatch(10.01, 10, "EUR"), true);
  assert.equal(sumsMatch(10.05, 10, "EUR"), false);
});

test("odd lines: quantity x unit price is not the line total", () => {
  const lines = [
    { quantity: 2, unitPrice: 500, lineTotal: 1000 },
    { quantity: 1, unitPrice: 499, lineTotal: 945 },
    { quantity: 0.734, unitPrice: 1290, lineTotal: 947 }, // weighed, rounded
    { quantity: 1, unitPrice: 0, lineTotal: -200 }, // discount
  ];
  assert.deepEqual(oddLines({ lines }), [1]);
});

test("no printed date: today, flagged, and fixed by setDraftDate", () => {
  const raw: RawReceipt = {
    store: "Shop", date: "2020-01-01", dateFound: false, currency: "HUF", total: 50000,
    lines: [{ ...l("LAPTOP", 50000), category: "tech" }],
  };
  const r = finishReceipt(raw, "gemini");
  assert.equal(r.date, todayBudapest());
  assert.equal(r.dateMissing, true);
  assert.equal("dateFound" in r, false);
  const fixed = setDraftDate(r, "2025-03-10");
  assert.equal(fixed.date, "2025-03-10");
  assert.equal(fixed.dateMissing, undefined);
  assert.equal(fixed.lines[0].guaranteeEnds, "2027-03-10"); // counted from the typed date
  assert.equal(finishReceipt({ ...raw, dateFound: true }, "gemini").dateMissing, undefined);
});

test("the demo sample folds its +2 year warranty into the TV, not a separate item", async () => {
  const { samples, sampleResult } = await import("../../src/lib/samples.ts");
  const r = sampleResult(samples.find((s) => s.id === "bemutato")!);
  assert.equal(r.lines.some((x) => (x.warrantyYears ?? 0) > 0 || /GARANCIA/.test(x.rawName)), false);
  const tv = r.lines.find((x) => x.rawName === "SAMSUNG QE65QN70HAU TV")!;
  assert.deepEqual(tv.extraWarranty, { years: 2, source: "receipt", price: 29990 });
  assert.equal(tv.guaranteeType, "extended");
  assert.equal(tv.guaranteeYears, 5);
  // The printed total (with the warranty) still matches.
  assert.equal(r.total, 1000935);
  assert.equal(r.sumMatches, true);
});

test("a warranty that has its own line is not counted twice", () => {
  const r = finishReceipt(
    raw(359980, [l("SAMSUNG 65 QLED TV", 329990), { ...l("GARANCIA +2 EV", 29990), warrantyYears: 2 }].map((x) => ({ ...x, category: "tech", kind: "durable" as const }))),
    "mock",
  );
  assert.equal(r.lines[0].extraWarranty?.years, 2);
  assert.equal(r.linesSum, 359980);
  assert.equal(r.sumMatches, true);
});
