// The price drop rules (see types.ts). Pure functions; the table lookup comes
// in as `rows`, so this runs in unit tests without a database.
// Relative .ts imports: the unit tests run this with Node.

import type { PriceRow } from "../savings/types.ts";
import type { DropItem, PriceDrop } from "./types.ts";
import { WITHDRAWAL_DAYS } from "../claim.ts";

// How long after buying a drop is still worth showing (price guarantees and
// the 14-day online withdrawal both fit in this).
export const WATCH_DAYS = 30;
// The online withdrawal period (elállás, 45/2014. Korm. rendelet).
export const RETURN_DAYS = WITHDRAWAL_DAYS;
// A drop smaller than this is noise ("from" prices move a few forints).
export const MIN_SAVING_FT = 20;
export const MIN_PERCENT = 0.02;

// Built-in "now" prices for lines of the sample receipts, so the demo always
// has a hit. Only used for receipts added as samples, labelled as demo prices.
export const DEMO_PRICES: { chain: string; rawName: string; nowEach: number; elsewhere?: { chain: string; price: number } }[] = [
  { chain: "Belvárosi Áruház Budapest", rawName: "PHILIPS EP2231 KAVEGEP", nowEach: 109990, elsewhere: { chain: "eMAG", price: 107990 } },
  { chain: "Belvárosi Áruház Budapest", rawName: "BALEA SAMPON 300ML", nowEach: 749 },
  // The online order: a big drop while its 14-day withdrawal still runs.
  { chain: "eMAG", rawName: "SONY WH-1000XM5 FEJHALLGATO", nowEach: 84990 },
  // The big demo receipt (src/lib/samples.ts "bemutato"): both kinds of drop.
  { chain: "Belvárosi Áruház webshop", rawName: "SONY WH-1000XM5 FEJHALLGATO", nowEach: 84990 },
  { chain: "Belvárosi Áruház webshop", rawName: "PHILIPS EP2231 KAVEGEP", nowEach: 109990, elsewhere: { chain: "eMAG", price: 107990 } },
];

const round = (n: number) => Math.round(n);

function drop(item: DropItem, nowEach: number, source: PriceDrop["source"], elsewhere: PriceDrop["elsewhere"]): PriceDrop | null {
  const diff = item.paidEach - nowEach;
  const saving = round(diff * item.quantity);
  if (!(nowEach > 0) || saving < MIN_SAVING_FT || diff / item.paidEach < MIN_PERCENT) return null;
  return {
    key: item.key,
    chain: item.chain,
    paidEach: round(item.paidEach),
    nowEach: round(nowEach),
    quantity: item.quantity,
    saving,
    percent: diff / item.paidEach,
    source,
    elsewhere: elsewhere && elsewhere.price <= nowEach - MIN_SAVING_FT ? elsewhere : null,
  };
}

// Same product (EAN), same chain, today's "from" price below what was paid.
export function findDrops(items: DropItem[], rows: ((ean: string) => PriceRow[]) | null): PriceDrop[] {
  const out: PriceDrop[] = [];
  for (const item of items) {
    if (!(item.paidEach > 0) || !(item.quantity > 0)) continue;
    const demo = item.sample
      ? DEMO_PRICES.find((d) => d.chain === item.chain && d.rawName === item.rawName)
      : undefined;
    if (demo) {
      const d = drop(item, demo.nowEach, "demo", demo.elsewhere ?? null);
      if (d) out.push(d);
      continue;
    }
    if (!item.ean || !rows) continue;
    const all = rows(item.ean).filter((r) => r.minPrice != null && r.minPrice > 0);
    const own = all.find((r) => r.chain.toLowerCase() === item.chain.toLowerCase());
    if (!own) continue;
    const other = all
      .filter((r) => r !== own)
      .sort((a, b) => a.minPrice! - b.minPrice!)[0];
    const d = drop(item, own.minPrice!, "arfigyelo", other ? { chain: other.chain, price: other.minPrice! } : null);
    if (d) out.push(d);
  }
  return out.sort((a, b) => b.saving - a.saving);
}

const dayMs = 86_400_000;
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / dayMs);

// Which lines of the receipts are still watched, and when each window ends.
export function watchInfo(start: string, today: string, online: boolean) {
  const age = daysBetween(start, today);
  return {
    watched: age >= 0 && age <= WATCH_DAYS,
    // Days left to withdraw from an online order (0 or less: too late).
    returnDaysLeft: online ? RETURN_DAYS - age : null,
  };
}
