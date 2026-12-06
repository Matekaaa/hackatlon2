// Match gate: impossible Árfigyelő candidates are dropped before ranking.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gate, lineBrand, vocabOf } from "../../src/lib/match/gate.ts";
import { packSimilarity, parsePack, type Pack } from "../../src/lib/match/normalize.ts";

const vocab = vocabOf(["Citrom", "Tusfürdő", "Mosogatószer", "Tejföl", "Pasztőrözött ESL tej, 2,8% zsírtart.", "Csirkecomb"]);
type Line = { rawName: string; productNameHu?: string; category: string };
// A candidate as findCandidates returns it: packFit against the line's pack.
const cand = (line: Line, name: string, categoryId: string | null, pack: Pack | null, unit: string | null = null) => ({
  name, categoryId, unit, pack,
  packFit: packSimilarity(parsePack(line.rawName), pack),
});
const names = (line: Line, cs: ReturnType<typeof cand>[]) => gate(line, cs, vocab).map((c) => c.name);

test("a grocery line never matches a drugstore product", () => {
  const l = { rawName: "Pink Gin 0,7l", category: "groceries" };
  assert.deepEqual(names(l, [cand(l, "Pink tusfürdő 700 ml", "143", { qty: 700, unit: "ml" })]), []);
});

test("750 g lemons are not a 500 ml dish soap, but are lemons", () => {
  const l = { rawName: "Citrom 750g", category: "groceries" };
  const soap = cand(l, "Citrom mosogatószer 500 ml", "134", { qty: 500, unit: "ml" });
  const lemon = cand(l, "Citrom 750 g", "32", { qty: 750, unit: "g" });
  assert.deepEqual(names(l, [soap, lemon]), ["Citrom 750 g"]);
  // Same verdict with the wrong app category: g vs ml alone drops it.
  assert.deepEqual(names({ ...l, category: "drugstore" }, [soap]), []);
});

test("a brand on the line keeps only that brand", () => {
  const l = { rawName: "COORS SÖR 0,5L", category: "groceries" };
  assert.equal(lineBrand(l.rawName, vocab), "coors");
  assert.deepEqual(
    names(l, [cand(l, "Coors Light sör 0,5 l", null, { qty: 500, unit: "ml" }), cand(l, "Dreher sör 0,5 l", null, { qty: 500, unit: "ml" })]),
    ["Coors Light sör 0,5 l"],
  );
  assert.equal(lineBrand("L OREAL PARIS ELSEVE 0,25L", vocab), "loreal");
  assert.deepEqual(names({ rawName: "L OREAL ELSEVE", category: "drugstore" }, [cand(l, "L'Oréal Paris Elseve sampon", "141", null)]), ["L'Oréal Paris Elseve sampon"]);
});

test("product words, abbreviations and own brands are not brands", () => {
  assert.equal(lineBrand("TEJF 20%", vocab), null);
  assert.equal(lineBrand("CSIRKE FELSOCOMB", vocab), null);
  assert.equal(lineBrand("CITROM", vocab), null);
  assert.equal(lineBrand("TS VERNARANCS 1KG", vocab), null);
});

test("milk sizes: 1 l keeps 1 l, 0.5 l drops 1.5 l", () => {
  const l = { rawName: "TEJ 1L", category: "groceries" };
  assert.equal(names(l, [cand(l, "Tej 1 l", "1", { qty: 1000, unit: "ml" })]).length, 1);
  const h = { rawName: "TEJ 0,5L", category: "groceries" };
  assert.equal(names(h, [cand(h, "Tej 1,5 l", "1", { qty: 1500, unit: "ml" })]).length, 0);
});

test("unknown pack sold per kg is dropped for a line in litres", () => {
  const l = { rawName: "TEJ 1L", category: "groceries" };
  assert.equal(names(l, [cand(l, "Tej", "1", null, "kg")]).length, 0);
  assert.equal(names(l, [cand(l, "Tej", "1", null, "l")]).length, 1);
});

test("pets lines keep nothing; unknown categories are kept", () => {
  const p = { rawName: "KUTYATAP 1KG", category: "pets" };
  assert.deepEqual(names(p, [cand(p, "Kutyatáp 1 kg", "50", { qty: 1000, unit: "g" })]), []);
  const l = { rawName: "TEJ 1L", category: "groceries" };
  assert.equal(names(l, [cand(l, "Tej 1 l", null, { qty: 1000, unit: "ml" }), cand(l, "Tej 1 l", "200", { qty: 1000, unit: "ml" })]).length, 2);
  assert.equal(names(l, [cand(l, "Alufólia 1 l", "129", null)]).length, 1);
});
