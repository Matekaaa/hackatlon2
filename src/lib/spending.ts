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
