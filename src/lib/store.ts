"use client";

import { pickMatch } from "./match/pick";
import { useSyncExternalStore } from "react";
import type { Currency } from "./currency";
import type { Lang } from "./i18n";
import { currentSlug, groupOfKind, placeCategory } from "./categories";
import { lineKey, receiptId, type ParsedReceipt } from "./receipt";
import type { Kind } from "./classify";
import { DEFAULT_COLLECTIBLE_MIN_FT } from "./classify";
import type { PriceCheck, SavingsReport } from "./savings/types";
import type { RecallResult } from "./recalls/types";
import type { DropResult } from "./priceDrops/types";
import { guaranteeFor } from "./warranty";
import { removeDraftLine } from "./draft";

// Small localStorage-backed stores: the app works from these. Every uploaded
// receipt is also kept, with its original file, in the server database
// (src/lib/db.ts), which the receipt page reads.

function makeStore<T>(key: string, fallback: T, fix?: (v: T) => T) {
  const listeners = new Set<() => void>();
  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  };
  const getRaw = () => localStorage.getItem(key);
  const parse = (raw: string | null): T => {
    if (raw == null) return fallback;
    try {
      const v = JSON.parse(raw) as T;
      return fix ? fix(v) : v;
    } catch {
      return fallback;
    }
  };
  const set = (value: T) => {
    localStorage.setItem(key, JSON.stringify(value));
    listeners.forEach((l) => l());
  };
  const use = (): T =>
    parse(useSyncExternalStore(subscribe, getRaw, () => null));
  return { use, set, get: () => parse(getRaw()) };
}

// ---- Receipts ----
export type SavedReceipt = ParsedReceipt & { id: string; savedAt: string };
// Receipts saved before categories were merged are read with the new slugs.
const receiptStore = makeStore<SavedReceipt[]>("receipts", [], (list) =>
  list.map((r) =>
    r.lines.some((l) => currentSlug(l.category) !== l.category)
      ? { ...r, lines: r.lines.map((l) => ({ ...l, category: currentSlug(l.category) })) }
      : r,
  ),
);
export const useReceipts = receiptStore.use;

export function addReceipt(r: ParsedReceipt): SavedReceipt {
  const id = receiptId(r);
  // Scanning the same receipt twice replaces it instead of counting it twice,
  // but keeps what the user set on the old copy: a corrected category or
  // kind, "used", delivery dates, product photos and free extra years.
  // Lines are paired by their printed text (see lineKey).
  const all = receiptStore.get();
  const old = all.find((x) => x.id === id);
  const oldByKey = new Map(old?.lines.map((o, j) => [lineKey(old.lines, j), o]));
  const deliveredOn = r.deliveredOn ?? old?.deliveredOn ?? null;
  const lines = r.lines.map((l, i) => {
    const o = oldByKey.get(lineKey(r.lines, i));
    if (!o && !deliveredOn) return l;
    const next = { ...l };
    if (o?.edited) Object.assign(next, { category: o.category, edited: true });
    if (o?.kindEdited) Object.assign(next, { kind: o.kind, kindEdited: true });
    if (o?.usedEdited) Object.assign(next, { used: o.used, usedEdited: true });
    if (o?.deliveredOn && !next.deliveredOn) next.deliveredOn = o.deliveredOn;
    if (o?.photo) next.photo = o.photo;
    // A free extra typed in by hand survives a rescan too, unless the new
    // scan found a paid one for this product (never count both).
    if (o?.extraWarranty?.source === "manual" && !next.extraWarranty)
      next.extraWarranty = o.extraWarranty;
    return withGuarantee(next, { ...r, deliveredOn });
  });
  const saved = { ...r, deliveredOn, lines, id, savedAt: new Date().toISOString() };
  receiptStore.set([saved, ...all.filter((x) => x.id !== id)]);
  return saved;
}

// Change one saved receipt in the browser and send the new copy to the
// server, so the receipt page and later rescans see it.
function updateReceipt(receiptId: string, fn: (r: SavedReceipt) => SavedReceipt) {
  const all = receiptStore.get();
  const r = all.find((x) => x.id === receiptId);
  if (!r) return;
  const next = fn(r);
  receiptStore.set(all.map((x) => (x.id === receiptId ? next : x)));
  fetch(`/api/receipts/${encodeURIComponent(receiptId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(next),
  }).catch(() => {});
}

const updateLine = (
  receiptId: string,
  index: number,
  fn: (l: SavedReceipt["lines"][number]) => SavedReceipt["lines"][number],
) =>
  updateReceipt(receiptId, (r) => ({
    ...r,
    lines: r.lines.map((l, i) => (i === index ? withGuarantee(fn(l), r) : l)),
  }));

// F6 one-tap fix on a saved item: Consumables (used up) or Valuables (twin).
// The category moves along when it is not one of the new group's.
export const setLineKind = (receiptId: string, index: number, kind: Kind) =>
  updateLine(receiptId, index, (l) => ({
    ...l,
    kind,
    kindEdited: true,
    category: placeCategory(l.category, groupOfKind(kind)),
  }));

// F7: the user marks an item as used (1-year legal guarantee, no warranty).
export const setLineUsed = (receiptId: string, index: number, used: boolean) =>
  updateLine(receiptId, index, (l) => ({ ...l, used, usedEdited: true }));

// F7: a product photo was saved or removed on the server.
export const setLinePhoto = (
  receiptId: string,
  index: number,
  photo: { savedAt: string } | null,
) => updateLine(receiptId, index, (l) => ({ ...l, photo }));

// F7: the delivery date of an online order; guarantees count from it.
export const setReceiptDelivered = (receiptId: string, date: string | null) =>
  updateReceipt(receiptId, (r) => {
    const next = { ...r, deliveredOn: date || null };
    return { ...next, lines: next.lines.map((l) => withGuarantee(l, next)) };
  });

// F5: store the savings report and price check on a saved receipt, in the
// browser copy and the server copy.
export function setReceiptSavings(
  receiptId: string,
  patch: { savings: SavingsReport | null; priceCheck: PriceCheck | null },
) {
  const all = receiptStore.get();
  const r = all.find((x) => x.id === receiptId);
  if (!r) return;
  const next = { ...r, ...patch };
  receiptStore.set(all.map((x) => (x.id === receiptId ? next : x)));
  fetch(`/api/receipts/${encodeURIComponent(receiptId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(next),
  }).catch(() => {});
}

// F4: the user confirmed or fixed a saved line's Árfigyelő match. Drops the
// savings report so the receipt page works it out again with the choice.
export function setLineMatch(receiptId: string, index: number, ean: string | null) {
  const all = receiptStore.get();
  const r = all.find((x) => x.id === receiptId);
  const m = r?.lines[index]?.match;
  if (!r || !m) return;
  const next = {
    ...r,
    // The answer applies to every line with the same printed text.
    lines: r.lines.map((l, i) =>
      i === index ? { ...l, match: pickMatch(m, ean) }
      : l.rawName === r.lines[index].rawName && l.match ? { ...l, match: pickMatch(l.match, ean) }
      : l,
    ),
    savings: null,
    priceCheck: null,
  };
  receiptStore.set(all.map((x) => (x.id === receiptId ? next : x)));
  fetch(`/api/receipts/${encodeURIComponent(receiptId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(next),
  }).catch(() => {});
}

// Recompute a line's guarantee after the user changed something on it.
function withGuarantee<L extends SavedReceipt["lines"][number]>(
  l: L,
  r: { date: string; currency: string; deliveredOn?: string | null },
): L {
  const g = guaranteeFor(l, r.date, r.currency, undefined, r.deliveredOn);
  return { ...l, guaranteeEnds: g?.ends ?? null, guaranteeType: g?.type ?? null, guaranteeYears: g?.years ?? null };
}

// The user moves one line to another category (and so maybe to the other
// main group); its guarantee date follows the new category.
export function setLineCategory(receiptId: string, index: number, slug: string) {
  receiptStore.set(
    receiptStore.get().map((r) =>
      r.id !== receiptId
        ? r
        : {
            ...r,
            lines: r.lines.map((l, i) =>
              i !== index || l.extraWarranty?.source === "receipt"
                ? l
                : withGuarantee({ ...l, category: slug, edited: true }, r),
            ),
          },
    ),
  );
}
// The user sets free extra warranty years by hand (from the store or the
// manufacturer). 0 removes it. A paid warranty found on the receipt is never
// overwritten, so it cannot be counted twice.
export function setLineExtraWarranty(
  receiptId: string,
  index: number,
  years: number,
) {
  receiptStore.set(
    receiptStore.get().map((r) =>
      r.id !== receiptId
        ? r
        : {
            ...r,
            lines: r.lines.map((l, i) =>
              i !== index || l.extraWarranty?.source === "receipt"
                ? l
                : withGuarantee(
                    {
                      ...l,
                      extraWarranty:
                        years > 0 ? { years, source: "manual" as const } : null,
                    },
                    r,
                  ),
            ),
          },
    ),
  );
}
// The item page saves all its edits to one line at once: the line itself,
// the receipt's delivery date, and (if a match was picked) the same pick on
// every line with the same printed text, which also drops the savings report.
export type LineEdits = {
  line: SavedReceipt["lines"][number];
  deliveredOn: string | null;
  matchEan?: string | null; // undefined: the match was not touched
};
export function saveLineEdits(receiptId: string, index: number, e: LineEdits) {
  updateReceipt(receiptId, (r) => {
    const picked = e.matchEan !== undefined;
    const base = { ...r, deliveredOn: e.deliveredOn || null };
    const lines = r.lines.map((l, i) =>
      i === index
        ? e.line
        : picked && l.rawName === e.line.rawName && l.match
          ? { ...l, match: pickMatch(l.match, e.matchEan!) }
          : l,
    );
    return {
      ...base,
      lines: lines.map((l) => withGuarantee(l, base)),
      ...(picked ? { savings: null, priceCheck: null } : {}),
    };
  });
}

// The user deletes one item from a saved receipt. Later lines move up one
// place, so their star keys (receiptId#index) move with them. Deleting the
// last item deletes the receipt. The server copy is updated to match.
export function deleteLine(receiptId: string, index: number) {
  const all = receiptStore.get();
  const r = all.find((x) => x.id === receiptId);
  if (!r || !r.lines[index]) return;
  const next = removeDraftLine(r, index);
  const empty = next.lines.length === 0;
  receiptStore.set(
    empty ? all.filter((x) => x.id !== receiptId) : all.map((x) => (x.id === receiptId ? next : x)),
  );

  const prefix = `${receiptId}#`;
  const shift = (keys: string[]) =>
    keys.flatMap((k) => {
      if (!k.startsWith(prefix)) return [k];
      const i = Number(k.slice(prefix.length));
      if (i === index) return [];
      return [i > index ? `${prefix}${i - 1}` : k];
    });
  starredStore.set(shift(starredStore.get()));
  unstarredStore.set(shift(unstarredStore.get()));

  const url = `/api/receipts/${encodeURIComponent(receiptId)}`;
  fetch(
    url,
    empty
      ? { method: "DELETE" }
      : {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        },
  ).catch(() => {});
}

// The user deletes a whole receipt (receipts ledger): the browser copy, its
// stars, and the server copy with its file.
export function deleteReceipt(receiptId: string) {
  receiptStore.set(receiptStore.get().filter((r) => r.id !== receiptId));
  const prefix = `${receiptId}#`;
  const keep = (keys: string[]) => keys.filter((k) => !k.startsWith(prefix));
  starredStore.set(keep(starredStore.get()));
  unstarredStore.set(keep(unstarredStore.get()));
  starredReceiptStore.set(without(starredReceiptStore.get(), receiptId));
  unstarredReceiptStore.set(without(unstarredReceiptStore.get(), receiptId));
  return fetch(`/api/receipts/${encodeURIComponent(receiptId)}`, {
    method: "DELETE",
  }).then(
    (res) => res.ok,
    () => false,
  );
}

export function clearReceipts() {
  receiptStore.set([]);
  starredStore.set([]);
  unstarredStore.set([]);
  starredReceiptStore.set([]);
  unstarredReceiptStore.set([]);
  // Also empty the server database of uploaded receipts.
  fetch("/api/receipts", { method: "DELETE" }).catch(() => {});
}

// ---- Starred items ----
// Item keys (see itemKey in spending.ts), kept apart from the receipts.
// `starred`: stars set by hand. `unstarred`: auto-starred items the user
// took the star off, so auto-starring does not put it back.
const starredStore = makeStore<string[]>("starred", []);
const unstarredStore = makeStore<string[]>("unstarred", []);
export const useStarred = starredStore.use;
export const useUnstarred = unstarredStore.use;

const without = (list: string[], key: string) => list.filter((x) => x !== key);
export function setStar(key: string, on: boolean, auto: boolean) {
  const manual = without(starredStore.get(), key);
  starredStore.set(on && !auto ? [...manual, key] : manual);
  const off = without(unstarredStore.get(), key);
  unstarredStore.set(!on && auto ? [...off, key] : off);
}

// ---- Auto-starring ----
// Items from this amount (stored in HUF) get a star automatically, unless
// the user turns it off in Settings. The key keeps its old name so the
// amount set under "Big purchases" carries over.
export const DEFAULT_AUTO_STAR_FT = 50_000;
const thresholdStore = makeStore<number>(
  "bigPurchaseThreshold",
  DEFAULT_AUTO_STAR_FT,
);
export const useAutoStarThreshold = thresholdStore.use;
// A new amount starts afresh: items the user took the star off by hand are
// starred again when they meet it.
export function setAutoStarThreshold(v: number) {
  if (v !== thresholdStore.get()) unstarredStore.set([]);
  thresholdStore.set(v);
}
const autoStarStore = makeStore<boolean>("autoStar", true);
export const useAutoStar = autoStarStore.use;
export const setAutoStar = autoStarStore.set;
// Also star items whose guarantee runs out soon (under a month left). Off
// until the user turns it on.
const autoStarSoonStore = makeStore<boolean>("autoStarExpiring", false);
export const useAutoStarExpiring = autoStarSoonStore.use;
export const setAutoStarExpiring = autoStarSoonStore.set;

// ---- Starred receipts ----
// The same idea for whole receipts, kept by receipt id: `starredReceipts` are
// stars set by hand, `unstarredReceipts` auto-starred receipts the user took
// the star off. A receipt is starred itself; having starred items on it does
// not make it so.
const starredReceiptStore = makeStore<string[]>("starredReceipts", []);
const unstarredReceiptStore = makeStore<string[]>("unstarredReceipts", []);
export const useStarredReceipts = starredReceiptStore.use;
export const useUnstarredReceipts = unstarredReceiptStore.use;
export function setReceiptStar(id: string, on: boolean, auto: boolean) {
  const manual = without(starredReceiptStore.get(), id);
  starredReceiptStore.set(on && !auto ? [...manual, id] : manual);
  const off = without(unstarredReceiptStore.get(), id);
  unstarredReceiptStore.set(!on && auto ? [...off, id] : off);
}

// Receipts from this total (stored in HUF) get a star automatically, unless
// turned off in Settings; separate from the amount for single items.
export const DEFAULT_RECEIPT_AUTO_STAR_FT = 75_000;
const receiptThresholdStore = makeStore<number>(
  "receiptAutoStarThreshold",
  DEFAULT_RECEIPT_AUTO_STAR_FT,
);
export const useReceiptAutoStarThreshold = receiptThresholdStore.use;
export function setReceiptAutoStarThreshold(v: number) {
  if (v !== receiptThresholdStore.get()) unstarredReceiptStore.set([]);
  receiptThresholdStore.set(v);
}
const receiptAutoStarStore = makeStore<boolean>("receiptAutoStar", true);
export const useReceiptAutoStar = receiptAutoStarStore.use;
export const setReceiptAutoStar = receiptAutoStarStore.set;

// The "!" on items whose guarantee runs out soon: on every list, or only on
// the Warranties pages (opened from the sidebar).
const warrantyAlertStore = makeStore<boolean>("warrantyAlertsEverywhere", true);
export const useWarrantyAlertsEverywhere = warrantyAlertStore.use;
export const setWarrantyAlertsEverywhere = warrantyAlertStore.set;

// ---- Collectibles (F6) ----
// A drink from this price per bottle (stored in HUF) is a collectible.
const collectibleStore = makeStore<number>("collectibleMinFt", DEFAULT_COLLECTIBLE_MIN_FT);
export const useCollectibleMinFt = collectibleStore.use;
export const setCollectibleMinFt = collectibleStore.set;
// The same, outside React (where an item's group is worked out).
export const getCollectibleMinFt = () =>
  typeof window === "undefined" ? DEFAULT_COLLECTIBLE_MIN_FT : collectibleStore.get();

// ---- Currency ----
const currencyStore = makeStore<Currency>("currency", "HUF");
export const useCurrency = currencyStore.use;
export const setCurrency = currencyStore.set;

// ---- Language ----
// English unless the user picks Hungarian in Settings.
const langStore = makeStore<Lang>("lang", "en");
export const useLang = (): Lang => (langStore.use() === "hu" ? "hu" : "en");
export const setLang = langStore.set;

// ---- Sidebar ----
// Section ids the user collapsed; every section is open by default.
const collapsedStore = makeStore<string[]>("sidebarCollapsed", []);
export const useCollapsedSections = collapsedStore.use;
export function toggleSection(id: string) {
  const cur = collapsedStore.get();
  collapsedStore.set(
    cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
  );
}

// ---- Product recalls ----
// The last check against EU Safety Gate alerts (src/lib/recalls), redone once
// a day or when the products change. `sig` says which products were checked.
export type RecallCheck = RecallResult & { sig: string; checkedAt: string };
const recallStore = makeStore<RecallCheck | null>("recallCheck", null);
export const useRecallCheck = recallStore.use;
export const getRecallCheck = recallStore.get;
export const setRecallCheck = recallStore.set;

// Hits the user marked "not mine": `${itemKey}|${alertId}`.
const dismissedRecallStore = makeStore<string[]>("recallDismissed", []);
export const useDismissedRecalls = dismissedRecallStore.use;
export const setDismissedRecalls = dismissedRecallStore.set;

// ---- Price drops ----
// The last price drop check (src/lib/priceDrops), redone once a day or when
// the watched lines change. `sig` says which lines were checked.
export type DropCheck = DropResult & { sig: string; checkedAt: string };
const dropStore = makeStore<DropCheck | null>("priceDropCheck", null);
export const useDropCheck = dropStore.use;
export const getDropCheck = dropStore.get;
export const setDropCheck = dropStore.set;

// Drops the user hid: `${itemKey}|${nowEach}` (a further drop shows again).
const dismissedDropStore = makeStore<string[]>("priceDropDismissed", []);
export const useDismissedDrops = dismissedDropStore.use;
export const setDismissedDrops = dismissedDropStore.set;

// Lines the user asked to watch by hand ("Watch price"); starred lines are
// watched anyway. Watched lines are checked whatever their age.
const priceWatchStore = makeStore<string[]>("priceWatch", []);
export const usePriceWatch = priceWatchStore.use;
export function togglePriceWatch(key: string) {
  const cur = priceWatchStore.get();
  priceWatchStore.set(cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]);
}

// Browser notifications for price drops of watched lines, and which drops
// were already notified (`${itemKey}|${nowEach}`).
const dropNotifyStore = makeStore<boolean>("priceDropNotify", false);
export const useDropNotify = dropNotifyStore.use;
export const setDropNotify = dropNotifyStore.set;
// Whether used-up goods (consumables) are checked for price drops too.
// Off by default: only valuables (and anything starred or watched) are.
const dropConsumablesStore = makeStore<boolean>("priceDropConsumables", false);
export const useDropConsumables = dropConsumablesStore.use;
export const setDropConsumables = dropConsumablesStore.set;
const dropNotifiedStore = makeStore<string[]>("priceDropNotified", []);
export const getDropNotified = dropNotifiedStore.get;
export const setDropNotified = dropNotifiedStore.set;
