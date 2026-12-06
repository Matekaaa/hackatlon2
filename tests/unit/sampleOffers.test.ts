// The demo receipt's built-in offers (src/lib/samples.ts): each one points at
// a line of the receipt, is cheaper than what was paid, and comes along as an
// exact web price when the sample is added.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_SAMPLE_ID, getSample, sampleResult, samples } from "../../src/lib/samples.ts";

test("every sample offer matches a line, is cheaper and links to Árukereső", () => {
  for (const s of samples) {
    for (const o of s.offers ?? []) {
      const l = s.raw.lines.find((x) => x.rawName === o.rawName);
      assert.ok(l, `${s.id}: no line ${o.rawName}`);
      assert.ok(o.price < l.unitPrice, `${o.rawName} is not cheaper`);
      if (!o.chain) assert.match(o.url, /^https:\/\/www\.arukereso\.hu\//); // own-chain offers (stage receipt) link elsewhere
    }
  }
});

test("the demo sample carries its offers as exact web prices on the right lines", () => {
  const s = getSample(DEMO_SAMPLE_ID)!;
  const r = sampleResult(s);
  assert.equal(r.webPrices?.length, s.offers?.length);
  for (const w of r.webPrices ?? []) {
    assert.equal(r.lines[w.index].rawName, w.rawName);
    assert.equal(w.exact, true);
  }
});
