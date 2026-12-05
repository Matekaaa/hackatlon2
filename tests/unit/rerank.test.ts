import { test } from "node:test";
import assert from "node:assert/strict";
import { fuzzyPick, validate, type RerankLine } from "../../src/lib/match/rerank.ts";
import { matchable } from "../../src/lib/match/match.ts";
import type { Scored } from "../../src/lib/match/products.ts";

const cand = (ean: string, score: number): Scored => ({
  ean, name: `P${ean}`, chain: "Tesco", minPrice: 100, minUnitPrice: 1, unit: "g",
  categoryId: "1", chains: ["Tesco"], score, pack: null,
});
const line = (n: number, cs: Scored[]): RerankLine => ({
  line: n, rawName: "X", name: "X", quantity: 1, unitPrice: 100, candidates: cs,
});

test("an EAN the model returns that is not a candidate becomes null", () => {
  const lines = [line(0, [cand("111", 0.9)]), line(3, [cand("222", 0.8)])];
  const out = validate(lines, {
    matches: [
      { line: 0, ean: "999", confidence: 0.95, reason: "made up" },
      { line: 3, ean: "222", confidence: 0.8, reason: "same" },
    ],
  });
  assert.equal(out[0].ean, null);
  assert.equal(out[0].confidence, 0);
  assert.equal(out[1].ean, "222");
  assert.equal(out[1].confidence, 0.8);
});

test("'none', missing lines and junk answers give no match", () => {
  const lines = [line(0, [cand("111", 0.9)]), line(1, [cand("222", 0.9)])];
  const out = validate(lines, { matches: [{ line: 0, ean: "none", confidence: 0.9 }] });
  assert.deepEqual(out.map((o) => o.ean), [null, null]);
  assert.deepEqual(validate(lines, "garbage").map((o) => o.ean), [null, null]);
});

test("confidence is clamped to 0..1", () => {
  const out = validate([line(0, [cand("111", 0.9)])], {
    matches: [{ line: 0, ean: "111", confidence: 7, reason: "" }],
  });
  assert.equal(out[0].confidence, 1);
});

test("fuzzy pick needs a minimum score and is less sure without a clear lead", () => {
  assert.equal(fuzzyPick(line(0, [cand("1", 0.2)])).ean, null);
  const clear = fuzzyPick(line(0, [cand("1", 0.9), cand("2", 0.5)]));
  const close = fuzzyPick(line(0, [cand("1", 0.9), cand("2", 0.88)]));
  assert.equal(clear.ean, "1");
  assert.ok(close.confidence < clear.confidence);
});

test("only consumable product lines are matched", () => {
  const base = { productName: "x", quantity: 1, unitPrice: 500, lineTotal: 500 };
  assert.equal(matchable({ ...base, rawName: "TEJ 1L", category: "groceries" }), true);
  assert.equal(matchable({ ...base, rawName: "SAMPON", category: "drugstore" }), true);
  assert.equal(matchable({ ...base, rawName: "KUTYATAP", category: "pets" }), true);
  assert.equal(matchable({ ...base, rawName: "USB KABEL", category: "tech" }), false);
  assert.equal(matchable({ ...base, rawName: "BETÉTDÍJ", category: "groceries" }), false);
  assert.equal(matchable({ ...base, rawName: "KEDVEZMÉNY", category: "groceries" }), false);
  assert.equal(matchable({ ...base, rawName: "TEJ", category: "groceries", lineTotal: -200 }), false);
  assert.equal(matchable({ ...base, rawName: "GARANCIA +2 EV", category: "other", warrantyYears: 2 }), false);
  assert.equal(matchable({ ...base, rawName: "BETETDIJ PALACK", category: "other" }), false);
});
