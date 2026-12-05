import { test } from "node:test";
import assert from "node:assert/strict";
import { AI_CANDIDATES, clearHit, fuzzyPick, rerank, rerankInput, validate, type RerankLine } from "../../src/lib/match/rerank.ts";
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

test("clear text hits skip the AI, close or weak ones do not", () => {
  assert.equal(clearHit(line(0, [cand("1", 1.1), cand("2", 0.7)])), true);
  assert.equal(clearHit(line(0, [cand("1", 1.1)])), true);
  assert.equal(clearHit(line(0, [cand("1", 1.1), cand("2", 1.05)])), false); // close runner-up
  assert.equal(clearHit(line(0, [cand("1", 0.8), cand("2", 0.3)])), false); // weak top hit
  assert.equal(clearHit(line(0, [])), false);
});

test("the AI sees the top candidates only, and cannot pick one beyond them", () => {
  const cs = Array.from({ length: 10 }, (_, i) => cand(String(i), 1 - i * 0.01));
  assert.equal(rerankInput([line(0, cs)])[0].candidates.length, AI_CANDIDATES);
  const out = validate([line(0, cs)], { matches: [{ line: 0, ean: "9", confidence: 0.9 }] });
  assert.equal(out[0].ean, null);
});

test("rerank sends batches of 30 together, with a thinking level", async () => {
  const lines = Array.from({ length: 45 }, (_, i) => line(i, [cand(`e${i}`, 0.5)]));
  const reqs: { config: { thinkingConfig?: unknown } }[] = [];
  let open = 0, maxOpen = 0;
  const ai = {
    models: {
      async generateContent(req: unknown) {
        reqs.push(req as (typeof reqs)[number]);
        open++; maxOpen = Math.max(maxOpen, open);
        await new Promise((r) => setTimeout(r, 10));
        open--;
        const body = JSON.stringify(req);
        const ids = [...body.matchAll(/\\"line\\":(\d+)/g)].map((m) => Number(m[1]));
        return { text: JSON.stringify({ matches: ids.map((l) => ({ line: l, ean: `e${l}`, confidence: 0.9 })) }) };
      },
    },
  };
  const out = await rerank(ai, "m", lines);
  assert.equal(reqs.length, 2);
  assert.equal(maxOpen, 2);
  assert.ok(reqs.every((r) => r.config.thinkingConfig));
  assert.equal(out.length, 45);
  assert.ok(out.every((o) => o.ean === `e${o.line}`));
});
