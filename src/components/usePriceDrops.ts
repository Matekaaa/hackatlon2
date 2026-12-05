"use client";

import { useEffect, useSyncExternalStore } from "react";
import { chainName } from "@/lib/chains";
import { MATCH_THRESHOLD } from "@/lib/match/types";
import { watchInfo } from "@/lib/priceDrops/drops";
import type { DropItem, DropResult, PriceDrop } from "@/lib/priceDrops/types";
import { itemName } from "@/lib/i18n";
import { notify } from "@/lib/notify";
import { lineKind } from "@/lib/classify";
import { FALLBACK_RATES } from "@/lib/currency";
import { allItems, itemKey, todayIso } from "@/lib/spending";
import { useStars } from "./useStars";
import { useT } from "./useT";
import {
  getDropCheck,
  getDropNotified,
  setDropNotified,
  useDropNotify,
  useDropConsumables,
  getCollectibleMinFt,
  usePriceWatch,
  setDismissedDrops,
  setDropCheck,
  useDismissedDrops,
  useDropCheck,
  useReceipts,
  type SavedReceipt,
} from "@/lib/store";

const DAY_MS = 24 * 60 * 60 * 1000;

export type DropHit = PriceDrop & {
  receipt: SavedReceipt;
  index: number;
  returnDaysLeft: number | null; // online order: days left to withdraw
  followed: boolean; // starred or watched by hand
};

// What each line really cost: a discount line nets off the line above it.
function netPaid(lines: SavedReceipt["lines"]) {
  const paid = lines.map((l) => l.lineTotal);
  lines.forEach((l, i) => {
    if (l.lineTotal >= 0) return;
    let j = i - 1;
    while (j >= 0 && lines[j].lineTotal < 0) j--;
    if (j >= 0) paid[j] += l.lineTotal;
    paid[i] = 0;
  });
  return paid;
}

// Lines that can be checked: HUF, whole pieces (weighed goods have no pack
// price), not a discount or a paid warranty. Bought in the last 30 days, or
// followed (starred or watched by hand) at any age.
function watchedItems(
  receipts: SavedReceipt[],
  today: string,
  followed: Set<string>,
  consumables: boolean,
): DropItem[] {
  const out: DropItem[] = [];
  for (const r of receipts) {
    if (r.currency !== "HUF") continue;
    const recent = watchInfo(r.deliveredOn || r.date, today, !!r.deliveredOn).watched;
    const paid = netPaid(r.lines);
    r.lines.forEach((l, index) => {
      const key = itemKey(r.id, index);
      if (!recent && !followed.has(key)) return;
      // Used-up goods only when the setting is on (or the user follows it).
      if (
        !consumables &&
        !followed.has(key) &&
        lineKind(l, r, { collectibleMinFt: getCollectibleMinFt(), rates: FALLBACK_RATES }).kind === "consumable"
      )
        return;
      const q = l.quantity > 0 ? l.quantity : 1;
      if (paid[index] <= 0 || !Number.isInteger(q) || (l.warrantyYears ?? 0) > 0) return;
      const m = l.match;
      const trusted = !!m?.ean && (m.confirmed === true || m.confidence >= MATCH_THRESHOLD);
      if (!trusted && r.source !== "mock") return;
      out.push({
        key: itemKey(r.id, index),
        ean: trusted ? m!.ean : null,
        chain: chainName(r.store),
        rawName: l.rawName,
        paidEach: paid[index] / q,
        quantity: q,
        sample: r.source === "mock",
      });
    });
  }
  return out;
}

function signature(items: DropItem[]) {
  let h = 0;
  for (const c of items.map((i) => `${i.key}${i.ean}${i.paidEach}`).join("|"))
    h = (h * 31 + c.charCodeAt(0)) | 0;
  return `${items.length}:${h}`;
}

// Whether a check is running, shared by every component (not saved).
let checking = false;
const listeners = new Set<() => void>();
const setChecking = (v: boolean) => {
  checking = v;
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

async function check(items: DropItem[], sig: string) {
  setChecking(true);
  try {
    const res = await fetch("/api/price-drops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as DropResult;
    setDropCheck({ ...data, sig, checkedAt: new Date().toISOString() });
  } catch {
    // Keep the last result; the next app start tries again.
  } finally {
    setChecking(false);
  }
}

// Starts a check unless one runs, or the last one is from today for the same lines.
function maybeCheck(items: DropItem[], sig: string) {
  if (!items.length || checking) return;
  const last = getDropCheck();
  const fresh = last && last.sig === sig && Date.now() - Date.parse(last.checkedAt) < DAY_MS;
  if (!fresh) void check(items, sig);
}

// Products bought in the last 30 days that are cheaper now than what was paid.
// Checks when the app opens: again only after a day, or when the lines change.
export function usePriceDrops() {
  const receipts = useReceipts();
  const stored = useDropCheck();
  const dismissed = useDismissedDrops();
  const manual = usePriceWatch();
  const notifyOn = useDropNotify();
  const consumables = useDropConsumables();
  const { isStarred } = useStars();
  const { t, lang } = useT();
  const busy = useSyncExternalStore(subscribe, () => checking, () => false);
  const followed = new Set(manual);
  for (const i of allItems(receipts)) if (isStarred(i)) followed.add(itemKey(i.receiptId!, i.index!));
  // The clock is only read with receipts (prerendering has none).
  const today = receipts.length ? todayIso() : "";
  const items = receipts.length ? watchedItems(receipts, today, followed, consumables) : [];
  const sig = signature(items);

  useEffect(() => {
    maybeCheck(items, sig);
    // While the app stays open, look again every hour (new day, new prices).
    const timer = setInterval(() => maybeCheck(items, sig), 60 * 60 * 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const watched = new Set(items.map((i) => i.key));
  const byId = new Map(receipts.map((r) => [r.id, r]));
  const id = (d: PriceDrop) => `${d.key}|${d.nowEach}`;
  const hits: DropHit[] = [];
  const hidden: PriceDrop[] = [];
  for (const d of stored?.drops ?? []) {
    if (!watched.has(d.key)) continue;
    if (dismissed.includes(id(d))) {
      if (byId.has(d.key.slice(0, d.key.lastIndexOf("#")))) hidden.push(d);
      continue;
    }
    const cut = d.key.lastIndexOf("#");
    const rid = d.key.slice(0, cut);
    const idx = d.key.slice(cut + 1);
    const receipt = byId.get(rid);
    if (!receipt) continue;
    const online = !!receipt.deliveredOn;
    hits.push({
      ...d,
      receipt,
      index: Number(idx),
      returnDaysLeft: watchInfo(receipt.deliveredOn || receipt.date, today, online).returnDaysLeft,
      followed: followed.has(d.key),
    });
  }

  // A notification for each new drop of a followed line (once per price).
  const toNotify = notifyOn ? hits.filter((h) => h.followed).map((h) => ({ id: id(h), h })) : [];
  const notifySig = toNotify.map((x) => x.id).join(",");
  useEffect(() => {
    if (!notifySig) return;
    const done = getDropNotified();
    const fresh = toNotify.filter((x) => !done.includes(x.id));
    if (!fresh.length) return;
    setDropNotified([...done, ...fresh.map((x) => x.id)]);
    for (const { id: tag, h } of fresh) {
      const line = h.receipt.lines[h.index];
      void notify(
        t.priceDrops.notifyTitle(line ? itemName(line, lang) : "", t.priceDrops.saving(`${h.saving.toLocaleString("hu-HU")} Ft`, Math.round(h.percent * 100))),
        t.priceDrops.paidNow(`${h.paidEach.toLocaleString("hu-HU")} Ft`, `${h.nowEach.toLocaleString("hu-HU")} Ft`, h.chain),
        "/",
        tag,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifySig]);
  return {
    hits,
    checking: busy,
    dataDate: stored?.dataDate ?? null,
    dismiss: (d: PriceDrop) => setDismissedDrops([...dismissed, id(d)]),
    // Hidden drops can be brought back.
    hiddenCount: hidden.length,
    restoreHidden: () => {
      const back = new Set(hidden.map(id));
      setDismissedDrops(dismissed.filter((x) => !back.has(x)));
    },
  };
}
