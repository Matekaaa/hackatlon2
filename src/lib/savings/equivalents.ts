// Equivalent products (PRD F5b): when the same EAN is not listed at another
// chain, price the line at the cheapest product of the same Árfigyelő
// category, for the same quantity. A famous brand only stands in for itself.
// Pure functions, no database. Relative .ts imports: scripts run this with Node.

import { normalize, parsePack, type Pack } from "../match/normalize.ts";
import type { PriceRow } from "./types.ts";

// ---- Category of a line ----

type Cand = { categoryId: string | null; categoryName?: string | null; score?: number };

// Category of a line: the trusted product's, else the one most of the top
// candidates agree on (3 of 5, 2 of 3, or all when fewer exist). Confidence
// is 0.55 + 0.45 x the share that agrees, so 3 of 5 passes the 0.7 floor.
export function categoryOf(
  chosen: Cand | undefined,
  candidates: Cand[],
): { id: string; name: string | null; confidence: number } | null {
  if (chosen?.categoryId) {
    return { id: chosen.categoryId, name: chosen.categoryName ?? null, confidence: 0.9 };
  }
  const top = candidates.slice(0, 5);
  if (top.length === 0 || (top[0].score ?? 1) < 0.55) return null;
  const counts = new Map<string, { n: number; name: string | null }>();
  for (const c of top) {
    if (!c.categoryId) continue;
    const e = counts.get(c.categoryId) ?? { n: 0, name: c.categoryName ?? null };
    e.n++;
    counts.set(c.categoryId, e);
  }
  const [id, e] = [...counts].sort((a, b) => b[1].n - a[1].n)[0] ?? [];
  if (!id || !e) return null;
  const need = top.length >= 5 ? 3 : top.length >= 3 ? 2 : top.length;
  if (e.n < need) return null;
  return { id, name: e.name, confidence: Math.min(1, 0.55 + 0.45 * (e.n / top.length)) };
}

export const CATEGORY_FLOOR = 0.7;

// ---- Brands ----

// Chain own brands and the words that start them, normalised. Edit freely.
export const OWN_BRAND_TOKENS = new Set([
  "ts", "tesco", "spar", "sbudget", "lidl", "milbona", "pilos", "aldi", "milsani", "penny", "auchan",
  "rossmann", "isana", "dm", "balea", "dmbio", "muller", "alverde", "freshona", "cien", "tulipan",
]);
// Words that describe a product but are not a brand.
export const GENERIC_WORDS = new Set([
  "bio", "friss", "magyar", "hazai", "extra", "natur", "szeletelt", "csomagolt", "lazac", "premium",
]);

const norm = (t: string) => normalize(t.replace(/&/g, " "));

// First word of the product name, "s budget" counted as one token.
export function brandToken(name: string): string | null {
  const w = norm(name).split(" ").filter(Boolean);
  if (w.length === 0) return null;
  // "S Budget", "L Oreal", "H S": a lone letter is part of the brand.
  if (w[0].length === 1 && w[1]) return w[0] + w[1];
  return w[0];
}

// A line is brand-locked unless it is a chain's own brand or has no brand at
// all (the first word is a plain description or part of the category name,
// like "paradicsom" in the category "Paradicsom"). When unsure: locked.
export function brandLock(
  name: string,
  categoryName: string | null | undefined,
): { locked: boolean; brand: string | null } {
  const b = brandToken(name);
  if (!b) return { locked: false, brand: null };
  if (OWN_BRAND_TOKENS.has(b)) return { locked: false, brand: b };
  if (GENERIC_WORDS.has(b)) return { locked: false, brand: null };
  const cat = categoryName ? norm(categoryName).split(" ") : [];
  if (cat.some((c) => c === b || (b.length >= 4 && (c.startsWith(b) || b.startsWith(c) && c.length >= 4)))) {
    return { locked: false, brand: null };
  }
  return { locked: true, brand: b };
}

export const isBio = (name: string) => /\b(bio|organic|okologiai)\b/.test(norm(name));

// ---- Quantity ----

export type Qty = { amount: number; unit: "kg" | "l" | "db" };

// Bought quantity in kg, l or db: weighed lines by weight, else pack x count.
export function boughtQty(
  texts: (string | undefined)[],
  quantity: number,
  weighed: boolean,
  rowUnit?: string | null,
): Qty | null {
  const q = quantity > 0 ? quantity : 1;
  const pack = texts.map((t) => (t ? parsePack(t) : null)).find(Boolean) as Pack | null | undefined;
  if (weighed) {
    const u = rowUnit === "l" ? "l" : rowUnit === "db" ? "db" : "kg";
    return { amount: q, unit: u };
  }
  if (!pack) return null;
  const f = packToQty(pack);
  return { amount: f.amount * q, unit: f.unit };
}

export const packToQty = (p: Pack): Qty =>
  p.unit === "db" ? { amount: p.qty, unit: "db" } : { amount: p.qty / 1000, unit: p.unit === "g" ? "kg" : "l" };

// ---- Cheapest equivalent per chain ----

export type Priced = {
  kind: "same" | "equivalent";
  cost: number;
  name: string;
  ean: string;
  chain: string;
};

// For one line: the cheapest way to buy the same thing at each chain.
//  - `sameRows`: rows of the line's own EAN (any chain)
//  - `catRows`: rows of its category (any chain), used for equivalents
// Rows of the receipt's own chain are skipped by the caller's filter.
export function pricedByChain(opts: {
  sameRows: PriceRow[];
  catRows: PriceRow[];
  qty: Qty | null;
  quantity: number; // count on the receipt
  weighed: boolean;
  locked: boolean;
  brand: string | null;
  bio: boolean;
  allow: (chain: string) => boolean;
  paid?: number; // what was paid, to drop implausible equivalents
}): Map<string, Priced> {
  const out = new Map<string, Priced>();
  const put = (r: PriceRow, kind: Priced["kind"], cost: number) => {
    if (!opts.allow(r.chain) || !(cost > 0)) return;
    // A wrong category shows as a price far from what was paid: drop it.
    if (kind === "equivalent" && opts.paid && opts.paid > 0 && (cost > opts.paid * 4 || cost < opts.paid * 0.15)) return;
    const cur = out.get(r.chain);
    if (!cur || cost < cur.cost || (cost === cur.cost && kind === "same" && cur.kind !== "same")) {
      out.set(r.chain, { kind, cost, name: r.name, ean: r.ean, chain: r.chain });
    }
  };
  const unitPrice = (r: PriceRow) => (r.minUnitPrice != null && r.minUnitPrice > 0 ? r.minUnitPrice : null);

  // Exact product: pack price x count (weighed: unit price x weight).
  for (const r of opts.sameRows) {
    const p = opts.weighed ? unitPrice(r) : r.minPrice;
    if (p != null && p > 0) put(r, "same", p * opts.quantity);
  }
  if (!opts.qty) return out;

  // Equivalents: same category, same unit kind, unit price x quantity bought.
  let pool = opts.catRows.filter((r) => r.unit === opts.qty!.unit && unitPrice(r) != null);
  if (opts.locked) {
    pool = pool.filter((r) => opts.brand && brandToken(r.name) === opts.brand);
  }
  pool = pool.filter((r) => isBio(r.name) === opts.bio);
  // Prefer packs within half to double the bought size, widen when none fit.
  const per = (opts.qty.amount / (opts.weighed ? 1 : opts.quantity)) || 0;
  const near = pool.filter((r) => !r.packQty || !per || (r.packQty >= per * 0.5 && r.packQty <= per * 2));
  const byChain = new Map<string, PriceRow[]>();
  for (const r of pool) byChain.set(r.chain, [...(byChain.get(r.chain) ?? []), r]);
  for (const [chain, rows] of byChain) {
    const pick = near.filter((r) => r.chain === chain);
    for (const r of pick.length ? pick : rows) put(r, "equivalent", unitPrice(r)! * opts.qty.amount);
    void chain;
  }
  return out;
}
