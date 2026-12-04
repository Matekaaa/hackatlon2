import type { ParsedReceipt } from "./receipt";

// The last scanned receipt is kept in the browser only (no database yet).
const KEY = "lastReceipt";
const listeners = new Set<() => void>();

export function saveLastReceipt(r: ParsedReceipt) {
  localStorage.setItem(KEY, JSON.stringify(r));
  listeners.forEach((l) => l());
}

export const subscribeLastReceipt = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const getLastReceiptRaw = () => localStorage.getItem(KEY);
