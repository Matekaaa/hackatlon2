import { categories } from "./categories";
import { convert, FALLBACK_RATES, type Rates } from "./currency";
import type { SavedReceipt } from "./store";

export type Item = SavedReceipt["lines"][number] & {
  store?: string;
  date?: string;
  currency?: string;
};

export const allItems = (receipts: SavedReceipt[]): Item[] =>
  receipts.flatMap((r) =>
    r.lines.map((l) => ({
      ...l,
      store: r.store,
      date: r.date,
      currency: r.currency,
    })),
  );

// Amount in HUF, the currency the Big purchases threshold is stored in.
export const toHuf = (i: Item, rates: Rates | null) =>
  convert(i.lineTotal, i.currency ?? "HUF", "HUF", rates ?? FALLBACK_RATES);

export function spendingByCategory(items: Item[], rates: Rates | null) {
  return categories
    .map((c) => {
      const inCat = items.filter((i) => i.category === c.slug);
      return {
        category: c,
        totalHuf: inCat.reduce((s, i) => s + toHuf(i, rates), 0),
        count: inCat.length,
      };
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.totalHuf - a.totalHuf);
}

// Today as YYYY-MM-DD in local time, comparable with guaranteeEnds.
export const todayIso = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// Every item that got a guarantee date, still running ones first (soonest
// expiry first), then expired ones (most recently expired first).
// The clock is only read when there is something to compare, so prerendering
// (where the localStorage receipts are always empty) never touches it.
export type WarrantyItem = Item & { guaranteeEnds: string; expired: boolean };

export function warrantyItems(items: Item[], today?: string): WarrantyItem[] {
  const dated = items.filter((i) => i.guaranteeEnds != null);
  if (dated.length === 0) return [];
  const t = today ?? todayIso();
  const all = dated.map((i) => ({
    ...i,
    guaranteeEnds: i.guaranteeEnds!,
    expired: i.guaranteeEnds! < t,
  }));
  const active = all
    .filter((i) => !i.expired)
    .sort((a, b) => a.guaranteeEnds.localeCompare(b.guaranteeEnds));
  const expired = all
    .filter((i) => i.expired)
    .sort((a, b) => b.guaranteeEnds.localeCompare(a.guaranteeEnds));
  return [...active, ...expired];
}

// Categories that hold at least one item with a guarantee date.
// `active` counts the items still under guarantee.
export function warrantyByCategory(items: Item[], today?: string) {
  const all = warrantyItems(items, today);
  return categories
    .map((c) => {
      const inCat = all.filter((i) => i.category === c.slug);
      return {
        category: c,
        items: inCat,
        active: inCat.filter((i) => !i.expired).length,
      };
    })
    .filter((x) => x.items.length > 0);
}
