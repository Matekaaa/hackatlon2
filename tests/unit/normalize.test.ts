import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalize,
  packFrom,
  packSimilarity,
  parsePack,
  searchWords,
} from "../../src/lib/match/normalize.ts";

test("normalize strips accents, case and punctuation, keeps decimals", () => {
  assert.equal(normalize("Mizo TEJFÖL 20%, 330 g"), "mizo tejfol 20% 330 g");
  assert.equal(normalize("TS TEJ 2,8% 1L"), "ts tej 2.8% 1l");
  assert.equal(normalize("Árvíztűrő  tükörfúrógép!"), "arvizturo tukorfurogep");
});

test("parsePack reads receipt pack sizes into base units", () => {
  assert.deepEqual(parsePack("TS VERNARANCS 1KG"), { qty: 1000, unit: "g" });
  assert.deepEqual(parsePack("MIZO TEJFOL 20% 330G"), { qty: 330, unit: "g" });
  assert.deepEqual(parsePack("Mizo tejföl 330 g"), { qty: 330, unit: "g" });
  assert.deepEqual(parsePack("TS TEJ 2,8% 1L"), { qty: 1000, unit: "ml" });
  assert.deepEqual(parsePack("TOKAJI 0,5L"), { qty: 500, unit: "ml" });
  assert.deepEqual(parsePack("ASV VIZ 1,5 l"), { qty: 1500, unit: "ml" });
  assert.deepEqual(parsePack("SOR 6X0,5L"), { qty: 3000, unit: "ml" });
  assert.deepEqual(parsePack("TOJAS 10DB"), { qty: 10, unit: "db" });
  assert.deepEqual(parsePack("PARIZSI 20DKG"), { qty: 200, unit: "g" });
  assert.equal(parsePack("BANAN"), null);
  assert.equal(parsePack("TEJ 2,8%"), null);
});

test("packFrom reads the table's size and unit columns", () => {
  assert.deepEqual(packFrom(0.5, "l"), { qty: 500, unit: "ml" });
  assert.deepEqual(packFrom(330, "g"), { qty: 330, unit: "g" });
  assert.deepEqual(packFrom(1, "kg"), { qty: 1000, unit: "g" });
  assert.equal(packFrom(null, "g"), null);
  assert.equal(packFrom(1, "doboz"), null);
});

test("packSimilarity compares like units only", () => {
  assert.equal(packSimilarity({ qty: 330, unit: "g" }, { qty: 330, unit: "g" }), 1);
  assert.equal(packSimilarity({ qty: 500, unit: "ml" }, { qty: 500, unit: "g" }), 0);
  assert.equal(packSimilarity(null, { qty: 1, unit: "db" }), null);
});

test("searchWords expands shorthand and drops pack sizes, keeps fat %", () => {
  assert.deepEqual(searchWords("TS TEJF 20% 330G"), ["tesco", "tejfol", "20%"]);
  assert.deepEqual(searchWords("BARNA KENY 500G"), ["barna", "kenyer"]);
  assert.deepEqual(searchWords("SOR 6X0,5L"), ["sor"]);
});

test("searchWords handles shorthand that spans punctuation and can keep printed words", () => {
  assert.deepEqual(searchWords("H&S SAMPON 800ML"), ["head", "shoulders", "sampon"]);
  assert.deepEqual(searchWords("TS VERNARANCS 1KG", false), ["ts", "vernarancs"]);
});

test("normalize splits words on dots but keeps decimals", () => {
  assert.equal(normalize("A00 Csir.mellf.GMO kg"), "a00 csir mellf gmo kg");
  assert.equal(normalize("C00 Paradicsom k.250g"), "c00 paradicsom k 250g");
  assert.equal(normalize("ASV VIZ 1.5L"), "asv viz 1.5l");
});

test("searchWords drops a leading tax code and reads cherry tomato as koktél", () => {
  assert.deepEqual(searchWords("C00 Paradicsom k.250g"), ["paradicsom"]);
  assert.deepEqual(searchWords("A00 Csir.mellf.GMO kg"), ["csir", "mellf", "gmo", "kg"]);
  assert.deepEqual(searchWords("CHERRY PARADICSOM 250G"), ["koktel", "paradicsom"]);
  assert.deepEqual(searchWords("Cherry-paradicsom"), ["koktel", "paradicsom"]);
  assert.deepEqual(searchWords("Axe Cherry Fizz"), ["axe", "cherry", "fizz"]);
});
