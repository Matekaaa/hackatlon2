"use client";

import { useSyncExternalStore } from "react";
import type { Currency } from "./currency";
import type { ParsedReceipt } from "./receipt";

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

export function addReceipt(r: ParsedReceipt) {
  const id = `${r.store}|${r.date}|${r.total}`;
  // Scanning the same receipt twice replaces it instead of counting it twice.
  const rest = receiptStore.get().filter((x) => x.id !== id);
  receiptStore.set([
    { ...r, id, savedAt: new Date().toISOString() },
    ...rest,
  ]);
}
export const clearReceipts = () => receiptStore.set([]);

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
