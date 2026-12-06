import { categories, getCategory, groupOf, groupOfKind, placeCategory, type GroupId } from "./categories";
import { DEFAULT_COLLECTIBLE_MIN_FT, lineKind } from "./classify";
import { getGuaranteeOpts, getKindOpts } from "./store";
import { convert, FALLBACK_RATES, type Rates } from "./currency";
import type { SavedReceipt } from "./store";
import { guaranteeFor, type Guarantee } from "./warranty";
import { chainName } from "./chains";
import { photoUrl } from "./receipt";

export type Item = SavedReceipt["lines"][number] & {
  store?: string;
  date?: string;
  currency?: string;
  receiptId?: string;
  index?: number; // line position on its receipt
  coversName?: string; // paid warranty line: the product it covers
  // A paid warranty with no line of its own (folded into this item, as on the
  // big demo sample): its price still counts in spending.
  foldedWarranty?: number;
  coversNameHu?: string; // the same, in Hungarian (if Gemini gave one)
  guarantee?: Guarantee | null; // both end dates, start, IM item (F7)
  receiptDeliveredOn?: string | null; // the receipt's delivery date
  photoUrl?: string; // where its product photo is (F7), whether or not one exists
};

// Stable id of one receipt line, used for stars.
export const itemKey = (receiptId: string, index: number) =>
  `${receiptId}#${index}`;

// The item page: /categories/<category>/<receiptId#index, encoded>.
export const itemHref = (category: string, receiptId: string, index: number) =>
  `/categories/${category}/${encodeURIComponent(itemKey(receiptId, index))}`;

// The receipt id and line index back from the last part of that address
// (the router may hand it over still encoded).
export function parseItemParam(param: string): { receiptId: string; index: number } | null {
  let raw = param;
  try {
    if (/%[0-9A-Fa-f]{2}/.test(raw)) raw = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const at = raw.lastIndexOf("#");
  const index = Number(raw.slice(at + 1));
  if (at < 1 || !Number.isInteger(index) || index < 0) return null;
  return { receiptId: raw.slice(0, at), index };
}

// A line saved before lines kept their collectible price was saved under the
// default amount, so a new amount does not re-sort it unless asked to.
export const savedLine = <L extends { collectibleCutFt?: number }>(l: L): L =>
  l.collectibleCutFt == null ? { ...l, collectibleCutFt: DEFAULT_COLLECTIBLE_MIN_FT } : l;

// The guarantee is worked out again here, so receipts saved under older rules
// (a flat 2 years for everything) get the current type and end date.
export const allItems = (receipts: SavedReceipt[]): Item[] =>
  receipts.flatMap((r) => {
    const covered = new Set(r.lines.flatMap((l) => (l.coversLine != null ? [l.coversLine] : [])));
    return r.lines.map((line, index) => {
      const l = savedLine(line);
      const g = guaranteeFor(l, r.date, r.currency, undefined, r.deliveredOn, getGuaranteeOpts());
      // The kind decides the group (used up = Consumables, twin = Valuables);
      // the category is always one of that group's.
      const { kind } = lineKind(l, r, getKindOpts());
      return {
        ...l,
        category: placeCategory(l.category, groupOfKind(kind)),
        guarantee: g,
        receiptDeliveredOn: r.deliveredOn ?? null,
        photoUrl: photoUrl(r.id, r.lines, index),
        guaranteeEnds: g?.ends ?? null,
        guaranteeType: g?.type ?? null,
        guaranteeYears: g?.years ?? null,
        store: r.store,
        date: r.date,
        currency: r.currency,
        receiptId: r.id,
        index,
        foldedWarranty:
          l.extraWarranty?.source === "receipt" && !covered.has(index)
            ? l.extraWarranty.price ?? 0
            : 0,
        coversName:
          l.coversLine != null ? r.lines[l.coversLine]?.productName : undefined,
        coversNameHu:
          l.coversLine != null
            ? r.lines[l.coversLine]?.productNameHu ||
              r.lines[l.coversLine]?.rawName
            : undefined,
      };
    });
  });

export const itemGroup = (i: Item): GroupId => {
  const c = getCategory(i.category);
  return c ? groupOf(c) : "consumable";
};

// Search rule shared by the library search and the warranty search.
// Finds an item by its English or Hungarian name, whichever language is on.
export const matchesQuery = (i: Item, query: string) => {
  const q = query.trim().toLowerCase();
  return (
    !q ||
    `${i.productName} ${i.productNameHu ?? ""} ${i.rawName} ${i.store ?? ""} ${chainName(i.store ?? "")}`
      .toLowerCase()
      .includes(q)
  );
};

// Amount in HUF, the currency the Big purchases threshold is stored in.
export const toHuf = (i: Item, rates: Rates | null) =>
  convert(i.lineTotal, i.currency ?? "HUF", "HUF", rates ?? FALLBACK_RATES);

export function spendingByCategory(items: Item[], rates: Rates | null) {
  return categories
    .map((c) => {
      const inCat = items.filter((i) => i.category === c.slug);
      return {
        category: c,
        totalHuf: inCat.reduce(
          (s, i) => s + toHuf(i, rates) + convert(i.foldedWarranty ?? 0, i.currency ?? "HUF", "HUF", rates ?? FALLBACK_RATES),
          0,
        ),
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
