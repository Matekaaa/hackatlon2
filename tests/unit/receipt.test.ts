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
