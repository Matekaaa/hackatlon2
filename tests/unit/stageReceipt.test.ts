// The stage receipt (src/lib/stageReceipt.ts): recognised by its hashes only,
// its stored reading adds up, and its offers are cheaper than what was paid.
import { test } from "node:test";
import assert from "node:assert/strict";
import { codeIsStage, dHashFromGrid, parseTescoCode, hammingHex, isStageReceipt, stageDHashes, stageHashes, stageOffers, stageReceipt } from "../../src/lib/stageReceipt.ts";
import { stageResult } from "../../src/lib/samples.ts";

test("recognised by the known file hash or a close dHash, nothing else", () => {
  assert.ok(isStageReceipt(stageHashes[0], null));
  assert.ok(isStageReceipt(stageHashes[0].toUpperCase(), null));
  assert.ok(isStageReceipt(null, stageDHashes[0]));
  // A few bits off (re-encoded, slightly cropped): still the same photo.
  const near = (parseInt(stageDHashes[0].slice(0, 4), 16) ^ 0b1011).toString(16).padStart(4, "0") + stageDHashes[0].slice(4);
  assert.equal(hammingHex(near, stageDHashes[0]), 3);
  assert.ok(isStageReceipt(null, near));
  // Another receipt photo (tests/fixtures/receipts/real/spar-2025.jpg).
  assert.equal(isStageReceipt("ff".repeat(32), "7170705161c18313"), false);
  assert.equal(isStageReceipt(null, null), false);
});

test("dHash compares neighbours left to right", () => {
  const rising = Array.from({ length: 72 }, (_, i) => i % 9);
  assert.equal(dHashFromGrid(rising), "0000000000000000");
  assert.equal(dHashFromGrid(rising.map((x) => -x)), "ffffffffffffffff");
});

test("the stored reading adds up and its offers are cheaper", () => {
  const r = stageResult();
  assert.equal(r.total, 2372);
  assert.equal(r.sumMatches, true);
  assert.equal(r.source, "mock");
  for (const o of stageOffers) {
    const l = stageReceipt.lines.find((x) => x.rawName === o.rawName);
    assert.ok(l, `no line ${o.rawName}`);
    assert.ok(o.price < l.unitPrice, `${o.rawName} is not cheaper`);
  }
  assert.equal(r.webPrices?.length, stageOffers.length);
  for (const w of r.webPrices ?? []) assert.equal(r.lines[w.index].rawName, w.rawName);
});

test("the receipt barcode gives store, date and time; all three must match", () => {
  assert.deepEqual(parseTescoCode("0612261122154097141339900218"), { date: "2026-12-06", time: "11:22", store: "4097" });
  assert.equal(codeIsStage("0612261122154097141339900218"), true);
  // Another till and transaction, same store and minute: still this purchase time.
  assert.equal(codeIsStage("0612261122154097142111100458"), true);
  assert.equal(codeIsStage("0612261123154097141339900218"), false); // 11:23
  assert.equal(codeIsStage("0712261122154097141339900218"), false); // 7 Dec
  assert.equal(codeIsStage("0612261122155555141339900218"), false); // other store
  assert.equal(codeIsStage("5999884034148"), false); // a product EAN
  assert.equal(isStageReceipt(null, null, undefined, ["0612261122154097141339900218"]), true);
});
