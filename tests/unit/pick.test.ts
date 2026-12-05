import { test } from "node:test";
import assert from "node:assert/strict";
import { matchSig, needsPick, pickMatch } from "../../src/lib/match/pick.ts";
import type { LineMatch, MatchCandidate } from "../../src/lib/match/types.ts";

const cand = (ean: string, name: string, categoryId: string): MatchCandidate => ({
  ean,
  name,
  chain: "Tesco",
  packSize: "1 l",
  minPrice: 315,
  minUnitPrice: 315,
  unit: "l",
  categoryId,
  categoryName: `cat ${categoryId}`,
  chains: ["Tesco"],
});
const unsure: LineMatch = {
  ean: "1",
  name: "Tesco UHT tej 2.8% 1 L",
  confidence: 0.6,
  method: "fuzzy",
  storeTracked: true,
  categoryId: null,
  candidates: [cand("1", "Tesco UHT tej 2.8% 1 L", "3"), cand("2", "Tesco ESL tej 2.8% 1 L", "1"), cand("3", "Free from tej", "69")],
};

test("unsure and AI-rejected matches ask; sure, confirmed or empty ones don't", () => {
  assert.equal(needsPick(unsure), true);
  assert.equal(needsPick({ ...unsure, ean: null, confidence: 0 }), true); // AI said none
  assert.equal(needsPick({ ...unsure, confidence: 0.9 }), false);
  assert.equal(needsPick({ ...unsure, confirmed: true }), false);
  assert.equal(needsPick({ ...unsure, candidates: [] }), false);
  assert.equal(needsPick(null), false);
});

test("picking a candidate makes it the confirmed match with its category", () => {
  const m = pickMatch(unsure, "2");
  assert.equal(m.ean, "2");
  assert.equal(m.name, "Tesco ESL tej 2.8% 1 L");
  assert.equal(m.confirmed, true);
  assert.equal(m.categoryId, "1");
  assert.equal(m.candidates.length, 3); // kept, so the choice can change
});

test("None of these clears the product but keeps it answered", () => {
  const m = pickMatch(unsure, null);
  assert.equal(m.ean, null);
  assert.equal(m.confirmed, true);
  assert.equal(needsPick(m), false);
});

test("an unknown EAN changes nothing; the signature follows choices", () => {
  assert.equal(pickMatch(unsure, "999"), unsure);
  assert.notEqual(matchSig([{ match: unsure }]), matchSig([{ match: pickMatch(unsure, "1") }]));
});

test("None of these after a pick drops the picked product's category", () => {
  const none = pickMatch(pickMatch(unsure, "1"), null);
  assert.equal(none.categoryId, null); // the 3 candidates are in 3 categories
  const agree = { ...unsure, candidates: unsure.candidates.map((c) => ({ ...c, categoryId: "3" })) };
  assert.equal(pickMatch(agree, null).categoryId, "3");
});
