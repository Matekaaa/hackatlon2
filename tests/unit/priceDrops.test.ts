// Price drop watcher: same EAN, same chain, cheaper now than what was paid.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findDrops, watchInfo } from "../../src/lib/priceDrops/drops.ts";
import type { PriceRow } from "../../src/lib/savings/types.ts";
import type { DropItem } from "../../src/lib/priceDrops/types.ts";

const row = (chain: string, minPrice: number): PriceRow => ({
  ean: "5997", name: "Pilos tej 1l", chain, minPrice, minUnitPrice: null, unit: "db",
});
const item = (over: Partial<DropItem> = {}): DropItem => ({
  key: "r#0", ean: "5997", chain: "Tesco", rawName: "PILOS TEJ 1L", paidEach: 499, quantity: 2, sample: false, ...over,
});
const rows = (list: PriceRow[]) => () => list;

test("a lower price at the same chain is a drop, with the cheapest other chain", () => {
  const [d] = findDrops([item()], rows([row("Tesco", 429), row("Spar", 449), row("Aldi", 399)]));
  assert.equal(d.saving, 140);
  assert.equal(d.nowEach, 429);
  assert.equal(d.source, "arfigyelo");
  assert.deepEqual(d.elsewhere, { chain: "Aldi", price: 399 });
});

test("only the chain it was bought in counts", () => {
  assert.equal(findDrops([item()], rows([row("Aldi", 299)])).length, 0);
});

test("tiny drops and price rises are ignored", () => {
  assert.equal(findDrops([item({ quantity: 1 })], rows([row("Tesco", 489)])).length, 0);
  assert.equal(findDrops([item()], rows([row("Tesco", 549)])).length, 0);
});

test("no table: only sample lines with a demo price give a hit", () => {
  const demo = item({ ean: null, chain: "Belvárosi Áruház Budapest", rawName: "PHILIPS EP2231 KAVEGEP", paidEach: 129990, quantity: 1, sample: true });
  const [d] = findDrops([demo, item()], null);
  assert.equal(d.source, "demo");
  assert.equal(d.saving, 20000);
  assert.equal(findDrops([{ ...demo, sample: false }], null).length, 0);
});

test("watch window is 30 days; online orders have 14 days to withdraw", () => {
  assert.deepEqual(watchInfo("2026-11-28", "2026-12-05", true), { watched: true, returnDaysLeft: 7 });
  assert.equal(watchInfo("2026-11-01", "2026-12-05", false).watched, false);
  assert.equal(watchInfo("2026-11-28", "2026-12-05", false).returnDaysLeft, null);
});
