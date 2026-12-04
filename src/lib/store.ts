"use client";

import { useSyncExternalStore } from "react";
import type { Currency } from "./currency";
import type { Lang } from "./i18n";
import type { ParsedReceipt } from "./receipt";
import { guaranteeFor } from "./warranty";

// Small localStorage-backed stores. Everything stays in the browser for now
// (no database yet).

function makeStore<T>(key: string, fallback: T) {
  const listeners = new Set<() => void>();
  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  };
  const getRaw = () => localStorage.getItem(key);
  const parse = (raw: string | null): T => {
    if (raw == null) return fallback;
    try {
      return JSON.parse(raw) as T;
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
const receiptStore = makeStore<SavedReceipt[]>("receipts", []);
export const useReceipts = receiptStore.use;

export function addReceipt(r: ParsedReceipt): SavedReceipt {
  const id = `${r.store}|${r.date}|${r.total}`;
  // Scanning the same receipt twice replaces it instead of counting it twice,
  // but keeps any category the user corrected on the old copy.
  const all = receiptStore.get();
  const old = all.find((x) => x.id === id);
  const lines = r.lines.map((l) => {
    const prev = old?.lines.find((o) => o.edited && o.rawName === l.rawName);
    // A free extra typed in by hand survives a rescan too, unless the new
    // scan found a paid one for this product (never count both).
    const manual = old?.lines.find(
      (o) => o.rawName === l.rawName && o.extraWarranty?.source === "manual",
    )?.extraWarranty;
    const next = prev ? { ...l, category: prev.category, edited: true } : l;
    const keepManual = manual && !next.extraWarranty;
    return prev || keepManual
      ? withGuarantee(
          { ...next, extraWarranty: keepManual ? manual : next.extraWarranty },
          r,
        )
      : l;
  });
  const saved = { ...r, lines, id, savedAt: new Date().toISOString() };
  receiptStore.set([saved, ...all.filter((x) => x.id !== id)]);
  return saved;
}

// Recompute a line's guarantee after the user changed something on it.
function withGuarantee<L extends SavedReceipt["lines"][number]>(
  l: L,
  r: { date: string; currency: string },
): L {
  const g = guaranteeFor(l, r.date, r.currency);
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
export const clearReceipts = () => receiptStore.set([]);

// ---- Starred items ----
// Item keys (see itemKey in spending.ts), kept apart from the receipts.
const starredStore = makeStore<string[]>("starred", []);
export const useStarred = starredStore.use;
export function toggleStar(key: string) {
  const cur = starredStore.get();
  starredStore.set(
    cur.includes(key) ? cur.filter((x) => x !== key) : [...cur, key],
  );
}

// ---- Settings ----
export const DEFAULT_BIG_PURCHASE_FT = 50_000;
const thresholdStore = makeStore<number>(
  "bigPurchaseThreshold",
  DEFAULT_BIG_PURCHASE_FT,
);
export const useBigPurchaseThreshold = thresholdStore.use;
export const setBigPurchaseThreshold = thresholdStore.set;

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
