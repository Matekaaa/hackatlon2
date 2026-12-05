// Web price lookup for receipt lines that have no usable Árfigyelő match
// (PRD F5b). Demo use: a few lookups per receipt, cached for 24 hours,
// one request at a time with a pause between requests.
// The price shown is whatever the shop's page says: indicative, and always
// labelled as a web price. Server only.

import { brandLock } from "../savings/equivalents.ts";
import { normalize } from "../match/normalize.ts";
import type { WebPrice } from "../savings/types.ts";
import { getCached, putCached, type Cached } from "./cache.ts";
import { overlap, parseHit, type Hit } from "./parse.ts";

// Chains whose robots.txt allows normal crawling (checked 5 Dec 2026):
// Kifli.hu, Spar and Auchan. Others are off until someone checks their terms.
export const RETAILERS: { chain: string; domain: string }[] = [
  { chain: "Kifli.hu", domain: "kifli.hu" },
  { chain: "Spar", domain: "spar.hu" },
  { chain: "Auchan", domain: "auchan.hu" },
];

export const MAX_LINES = 8;
export const MIN_OVERLAP = 0.6;

// A source of search hits for "<query> site:<domain>". Injectable for tests.
export type WebBackend = {
  name: string;
  search(query: string, domain: string): Promise<Hit[]>;
};

// Firecrawl search (needs FIRECRAWL_API_KEY). 2 credits per 10 results.
export function firecrawlBackend(apiKey: string, fetchImpl: typeof fetch = fetch): WebBackend {
  return {
    name: "firecrawl",
    async search(query, domain) {
      const res = await fetchImpl("https://api.firecrawl.dev/v2/search", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ query: `${query} site:${domain}`, limit: 5 }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Firecrawl search ${res.status}`);
      const json = (await res.json()) as { data?: { web?: Hit[] } };
      return (json.data?.web ?? []).filter((h) => h.url.includes(domain));
    },
  };
}

export const backendFromEnv = (): WebBackend | null =>
  process.env.FIRECRAWL_API_KEY ? firecrawlBackend(process.env.FIRECRAWL_API_KEY) : null;

type Line = { index: number; rawName: string; query: string; name: string };

// One result per chain: the hit whose name covers the query best and has a
// parsable price; a locked brand must appear in the name.
export function pick(line: Line, hits: Hit[], chain: string, now: Date): Cached | null {
  const lock = brandLock(line.name, null);
  let best: { c: Cached; o: number } | null = null;
  for (const h of hits) {
    const p = parseHit(h);
    if (!p) continue;
    const o = overlap(line.query, p.name);
    if (o < MIN_OVERLAP) continue;
    if (lock.locked && lock.brand && !normalize(p.name).includes(lock.brand)) continue;
    if (!best || o > best.o) {
      best = {
        o,
        c: { chain, name: p.name, price: p.price, unit: p.unit, packQty: p.packQty, unitPrice: p.unitPrice, url: h.url, fetchedAt: now.toISOString(), fuzzy: true },
      };
    }
  }
  return best?.c ?? null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function lookupWebPrices(
  lines: Line[],
  backend: WebBackend,
  opts: { delayMs?: number; now?: () => Date; retailers?: typeof RETAILERS } = {},
): Promise<WebPrice[]> {
  const delay = opts.delayMs ?? Number(process.env.WEB_DELAY_MS ?? 1000);
  const now = opts.now ?? (() => new Date());
  const out: WebPrice[] = [];
  let lastCall = 0;
  for (const l of lines.slice(0, MAX_LINES)) {
    const q = normalize(l.query);
    for (const r of opts.retailers ?? RETAILERS) {
      let c = getCached(q, r.chain, now().getTime());
      if (c === undefined) {
        const wait = lastCall + delay - Date.now();
        if (wait > 0) await sleep(wait);
        lastCall = Date.now();
        try {
          c = pick(l, await backend.search(l.query, r.domain), r.chain, now());
          putCached(q, r.chain, c, now().getTime());
        } catch (err) {
          console.error(`[web] ${r.chain} lookup failed`, err instanceof Error ? err.message : err);
          continue; // do not cache a failure
        }
      }
      if (c) out.push({ ...c, index: l.index, rawName: l.rawName });
    }
  }
  return out;
}
