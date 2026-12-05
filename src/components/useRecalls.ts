"use client";

import { useEffect, useSyncExternalStore } from "react";
import { MATCH_THRESHOLD } from "@/lib/match/types";
import type { RecallHit, RecallItem, RecallResult } from "@/lib/recalls/types";
import { allItems, itemKey, type Item } from "@/lib/spending";
import {
  getRecallCheck,
  setDismissedRecalls,
  setRecallCheck,
  useDismissedRecalls,
  useRecallCheck,
  useReceipts,
} from "@/lib/store";

const DAY_MS = 24 * 60 * 60 * 1000;

// What is sent for checking: names only, plus the matched barcode if trusted.
function toRecallItem(i: Item): RecallItem {
  const m = i.match;
  const trusted = m?.ean && (m.confirmed || m.confidence >= MATCH_THRESHOLD);
  return {
    key: itemKey(i.receiptId!, i.index!),
    names: [i.productName, i.productNameHu ?? "", i.rawName, m?.name ?? ""].filter(Boolean),
    ean: trusted ? m!.ean : null,
  };
}

// A short fingerprint of the product list, so a change triggers a new check.
function signature(items: RecallItem[]) {
  let h = 0;
  for (const c of items.map((i) => i.key + i.names[0]).join("|"))
    h = (h * 31 + c.charCodeAt(0)) | 0;
  return `${items.length}:${h}`;
}

// Whether a check is running or failed, shared by every component (not saved).
type Status = "idle" | "checking" | "failed";
let status: Status = "idle";
const listeners = new Set<() => void>();
const setStatus = (s: Status) => {
  status = s;
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

async function check(items: RecallItem[], sig: string) {
  setStatus("checking");
  try {
    const res = await fetch("/api/recalls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as RecallResult;
    setRecallCheck({ ...data, sig, checkedAt: new Date().toISOString() });
    setStatus("idle");
  } catch {
    setStatus("failed");
  }
}

// Starts a check unless one runs, or the last one is from today for the same products.
function maybeCheck(items: RecallItem[], sig: string, force: boolean) {
  if (!items.length || status === "checking") return;
  const last = getRecallCheck();
  const fresh = last && last.sig === sig && Date.now() - Date.parse(last.checkedAt) < DAY_MS;
  if (!fresh || force) void check(items, sig);
}

// The keys of the items with a recall that is not hidden. Reads the last
// check only (the sidebar starts it), so any list can call it cheaply.
export function useRecalledKeys() {
  const stored = useRecallCheck();
  const dismissed = useDismissedRecalls();
  return new Set(
    (stored?.hits ?? []).filter((h) => !dismissed.includes(`${h.key}|${h.alert.id}`)).map((h) => h.key),
  );
}

// The recalls for one item (not hidden), with a way to hide one. Reads the
// last check only, like useRecalledKeys.
export function useItemRecalls(key: string) {
  const stored = useRecallCheck();
  const dismissed = useDismissedRecalls();
  const id = (h: RecallHit) => `${h.key}|${h.alert.id}`;
  return {
    hits: (stored?.hits ?? []).filter((h) => h.key === key && !dismissed.includes(id(h))),
    dismiss: (h: RecallHit) => setDismissedRecalls([...dismissed, id(h)]),
  };
}

// The user's products that match a recall alert. Checks when the app opens:
// again only after a day, or when the products change.
export function useRecalls() {
  const receipts = useReceipts();
  const stored = useRecallCheck();
  const dismissed = useDismissedRecalls();
  const st = useSyncExternalStore(subscribe, () => status, () => "idle" as Status);
  const items = allItems(receipts);
  const payload = items.map(toRecallItem);
  const sig = signature(payload);

  useEffect(() => {
    maybeCheck(payload, sig, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const byKey = new Map(items.map((i) => [itemKey(i.receiptId!, i.index!), i]));
  const all = (stored?.hits ?? [])
    .map((h) => ({ ...h, item: byKey.get(h.key) }))
    .filter((h): h is RecallHit & { item: Item } => !!h.item);
  const id = (h: RecallHit) => `${h.key}|${h.alert.id}`;
  const hits = all.filter((h) => !dismissed.includes(id(h)));

  return {
    hits,
    hidden: all.length - hits.length,
    info: stored?.info ?? null,
    checkedAt: stored?.checkedAt ?? null,
    checking: st === "checking",
    error: st === "failed",
    itemCount: items.length,
    refresh: () => maybeCheck(payload, sig, true),
    dismiss: (h: RecallHit) => setDismissedRecalls([...dismissed, id(h)]),
    showHidden: () =>
      setDismissedRecalls(dismissed.filter((d) => !all.some((h) => id(h) === d))),
  };
}
