// F5b: web price parsing, picking, cache and pacing. No network: a fake
// backend and saved snippets (tests/fixtures/web/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const dbFile = path.join(os.tmpdir(), `web-prices-test-${process.pid}.db`);
process.env.WEB_PRICES_DB_PATH = dbFile;

const { parseHit, overlap } = await import("../../src/lib/web/parse.ts");
const { lookupWebPrices, pick, MAX_LINES } = await import("../../src/lib/web/lookup.ts");
const { getCached, putCached, TTL_MS } = await import("../../src/lib/web/cache.ts");

const fx = JSON.parse(readFileSync("tests/fixtures/web/kifli-tejfol.json", "utf8")) as {
  hits: { url: string; title: string; description: string }[];
};
const now = () => new Date("2026-12-05T10:00:00Z");
const one = [{ chain: "Kifli.hu", domain: "kifli.hu" }];
const line = (i: number, q: string) => ({ index: i, rawName: q.toUpperCase(), query: q, name: q });

test.after(() => rmSync(dbFile, { force: true }));

test("parse: the pack price, pack and unit price come out of a Kifli snippet", () => {
  const p = parseHit(fx.hits[0]);
  assert.equal(p?.price, 999); // next to 0,8 kg x 1249 Ft/kg = 999
  assert.equal(p?.unit, "kg");
  assert.equal(p?.packQty, 0.8);
  assert.equal(p?.unitPrice, 1249);
  assert.equal(p?.name, "Magyar Tejföl 20%");
});

test("parse: a snippet without a price, or with numbers that disagree, is dropped", () => {
  assert.equal(parseHit({ url: "u", title: "Tejföl", description: "Friss tejföl rendelés." }), null);
  assert.equal(parseHit({ url: "u", title: "Tej", description: "1 l. 400 Ft/l. 9999Ft." }), null);
});

test("pick: best name overlap wins, one result per chain", () => {
  const c = pick(line(0, "Magyar tejföl 20%"), fx.hits, "Kifli.hu", now());
  assert.equal(c?.name, "Magyar Tejföl 20%");
  assert.equal(c?.price, 999);
  assert.equal(c?.url, "https://www.kifli.hu/118674-magyar-tejfoel-20");
  assert.equal(c?.fetchedAt, "2026-12-05T10:00:00.000Z");
});

test("pick: a locked brand must be in the name; weak overlap gives nothing", () => {
  assert.equal(pick(line(0, "Mizo tejföl 20%"), fx.hits, "Kifli.hu", now()), null);
  assert.equal(pick(line(0, "csirkemell filé"), fx.hits, "Kifli.hu", now()), null);
  assert.ok(overlap("Magyar tejföl 20%", "Magyar Tejföl 20%") >= 0.6);
});

test("lookup: a miss calls the backend, a hit within 24 h does not, 'nothing found' is cached too", async () => {
  let calls = 0;
  const backend = { name: "fake", search: async () => { calls++; return fx.hits; } };
  const a = await lookupWebPrices([line(3, "Magyar tejföl 20% x1")], backend, { delayMs: 0, now, retailers: one });
  assert.equal(a.length, 1);
  assert.equal(a[0].index, 3);
  assert.equal(calls, 1);
  const b = await lookupWebPrices([line(3, "Magyar tejföl 20% x1")], backend, { delayMs: 0, now, retailers: one });
  assert.equal(b.length, 1);
  assert.equal(calls, 1); // cache hit
  let n = 0;
  const empty = { name: "fake", search: async () => { n++; return []; } };
  assert.deepEqual(await lookupWebPrices([line(0, "semmi sincs ilyen")], empty, { delayMs: 0, now, retailers: one }), []);
  await lookupWebPrices([line(0, "semmi sincs ilyen")], empty, { delayMs: 0, now, retailers: one });
  assert.equal(n, 1); // "nothing found" cached
});

test("lookup: a stale entry is looked up again; a failure is not cached", async () => {
  const stale = new Date(now().getTime() + TTL_MS + 1000);
  let calls = 0;
  const ok = { name: "fake", search: async () => { calls++; return fx.hits; } };
  await lookupWebPrices([line(0, "Magyar tejföl 20% y2")], ok, { delayMs: 0, now, retailers: one });
  await lookupWebPrices([line(0, "Magyar tejföl 20% y2")], ok, { delayMs: 0, now: () => stale, retailers: one });
  assert.equal(calls, 2);
  const boom = { name: "fake", search: async () => { throw new Error("down"); } };
  const origErr = console.error; console.error = () => {};
  assert.deepEqual(await lookupWebPrices([line(0, "Magyar tejföl 20% z3")], boom, { delayMs: 0, now, retailers: one }), []);
  console.error = origErr;
  assert.equal(getCached("magyar tejfol 20% z3", "Kifli.hu", now().getTime()), undefined);
});

test("lookup: at most MAX_LINES lines and requests are paced", async () => {
  putCached("x", "y", null); // db is open
  const times: number[] = [];
  const backend = { name: "fake", search: async () => { times.push(Date.now()); return []; } };
  const lines = Array.from({ length: MAX_LINES + 4 }, (_, i) => line(i, `termek ${i} pace`));
  await lookupWebPrices(lines.slice(0, 3), backend, { delayMs: 60, now, retailers: one });
  assert.equal(times.length, 3);
  assert.ok(times[1] - times[0] >= 55 && times[2] - times[1] >= 55);
  await lookupWebPrices(lines, backend, { delayMs: 0, now, retailers: one });
  assert.equal(times.length, 3 + MAX_LINES - 3); // the first 3 were cached
});
