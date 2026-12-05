// Sort order for item lists (library, category pages), kept in the URL as
// ?sort=name&dir=asc. The default (newest purchase first) is left out.

import { chainName } from "./chains";
import { itemName, type Lang } from "./i18n";
import { toHuf, type Item } from "./spending";
import type { Rates } from "./currency";

export const SORT_KEYS = ["date", "name", "price", "store"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = "asc" | "desc";
export type Sort = { key: SortKey; dir: SortDir };

// The direction a key starts in when picked: newest and dearest first, A–Z.
export const naturalDir: Record<SortKey, SortDir> = {
  date: "desc",
  name: "asc",
  price: "desc",
  store: "asc",
};
export const DEFAULT_SORT: Sort = { key: "date", dir: "desc" };

export function readSort(get: (name: string) => string | null): Sort {
  const k = get("sort");
  const key = (SORT_KEYS as readonly string[]).includes(k ?? "") ? (k as SortKey) : "date";
  const d = get("dir");
  const dir = d === "asc" || d === "desc" ? d : naturalDir[key];
  return { key, dir };
}

// URL params for a sort, leaving defaults out.
export const sortParams = (s: Sort) => ({
  sort: s.key === DEFAULT_SORT.key ? null : s.key,
  dir: s.dir === naturalDir[s.key] ? null : s.dir,
});

// Ties fall back to newest first, so equal names or stores stay in date order.
export function sortItems(items: Item[], s: Sort, lang: Lang, rates: Rates | null) {
  const collator = new Intl.Collator(lang === "hu" ? "hu" : "en", { sensitivity: "base" });
  const byDate = (a: Item, b: Item) => (b.date ?? "").localeCompare(a.date ?? "");
  const cmp = (a: Item, b: Item) => {
    switch (s.key) {
      case "name":
        return collator.compare(itemName(a, lang), itemName(b, lang));
      case "price":
        return toHuf(a, rates) - toHuf(b, rates);
      case "store":
        return collator.compare(chainName(a.store ?? ""), chainName(b.store ?? ""));
      default:
        return -byDate(a, b);
    }
  };
  const sign = s.dir === "asc" ? 1 : -1;
  return [...items].sort((a, b) => sign * cmp(a, b) || byDate(a, b));
}
