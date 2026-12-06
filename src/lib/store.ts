"use client";

import { pickMatch, sameLine } from "./match/pick";
import { useSyncExternalStore } from "react";
import type { Currency } from "./currency";
import type { Lang } from "./i18n";
import { currentSlug, groupOfKind, placeCategory } from "./categories";
import { lineKey, receiptId, type ParsedReceipt } from "./receipt";
import type { Kind, KindOpts } from "./classify";
import { FALLBACK_RATES } from "./currency";
import { DEFAULT_COLLECTIBLE_MIN_FT } from "./classify";
import type { PriceCheck, SavingsReport } from "./savings/types";
import type { RecallResult } from "./recalls/types";
import type { DropResult } from "./priceDrops/types";
import { guaranteeFor } from "./warranty";
import { removeDraftLine } from "./draft";

import { cancel, cancelAll, enqueue } from "./sync";
import { SETTING_KEYS, type SettingKey, type Settings } from "./settings";

// Small localStorage-backed stores: the app works from these, as a fast cache.
// With accounts the server is the source of truth: on load the signed-in
// user's receipts and settings are fetched (hydrate), and every change is
// written back (src/lib/sync.ts retries failed writes).
//
// User data lives under per-user keys ("u:<userId>:receipts"), so a shared
// browser never shows the previous person's data; signing out clears them.
// The local user (no accounts on the server) keeps the old plain keys.
// Device-only keys (sidebar, caches) are never per user.

type Mode = "supabase" | "local" | "test";
let uid: string | null = null;
let mode: Mode | null = null;
const UID_KEY = "afterbuy-uid";
const allStores = new Set<() => void>();
const notifyAll = () => allStores.forEach((n) => n());

// Before the session is known, only a cached local user is trusted at once.
if (typeof window !== "undefined") {
  try {
    if (localStorage.getItem(UID_KEY) === "local") {
      uid = "local";
      mode = null;
    }
  } catch {}
}

// The storage key of a user-data key for the current user (null: no user yet).
export function userKey(key: string): string | null {
  if (uid === null) return null;
  return uid === "local" ? key : `u:${uid}:${key}`;
}

let quiet = false; // true while writing what the server sent (no write-back)
let settingsTimer: ReturnType<typeof setTimeout> | null = null;
const settingsStores = new Map<SettingKey, { get: () => unknown; raw: () => string | null; setQuiet: (v: unknown) => void; clear: () => void }>();

function makeStore<T>(
  key: string,
  fallback: T,
  opts: { fix?: (v: T) => T; device?: boolean; deviceFallback?: boolean; initial?: () => T } = {},
) {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  allStores.add(notify);
  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  };
  const storageKey = () => (opts.device ? key : userKey(key));
  const getRaw = () => {
    const k = storageKey();
    const v = k ? localStorage.getItem(k) : null;
    // e.g. the language picked on the sign-in page, before any user.
    return v == null && opts.deviceFallback ? localStorage.getItem(key) : v;
  };
  const parse = (raw: string | null): T => {
    if (raw == null) return opts.initial?.() ?? fallback;
    try {
      const v = JSON.parse(raw) as T;
      return opts.fix ? opts.fix(v) : v;
    } catch {
      return fallback;
    }
  };
  const write = (value: T) => {
    const k = storageKey();
    if (!k) {
      // No user yet (e.g. the sign-in page): only the device-wide copy.
      if (opts.deviceFallback) {
        localStorage.setItem(key, JSON.stringify(value));
        notify();
      }
      return;
    }
    localStorage.setItem(k, JSON.stringify(value));
    if (opts.deviceFallback && k !== key) localStorage.setItem(key, JSON.stringify(value));
    notify();
  };
  const set = (value: T) => {
    write(value);
    if (!opts.device && !quiet && (SETTING_KEYS as string[]).includes(key)) scheduleSettingsPush();
  };
  if ((SETTING_KEYS as string[]).includes(key) && !opts.device) {
    settingsStores.set(key as SettingKey, {
      get: () => parse(getRaw()),
      raw: () => {
        const k = storageKey();
        return k ? localStorage.getItem(k) : null;
      },
      setQuiet: (v) => write(v as T),
      clear: () => {
        const k = storageKey();
        if (k) localStorage.removeItem(k);
        notify();
      },
    });
  }
  // What the server renders: the plain fallback, never the device default, so
  // hydration matches; the client then switches to the default.
  const serverRaw = () => JSON.stringify(fallback);
  const use = (): T =>
    parse(useSyncExternalStore(subscribe, getRaw, serverRaw));
  return { use, set, get: () => parse(getRaw()) };
}

const accounts = () => mode === "supabase" || mode === "test";
const syncedUser = () => accounts() && uid !== null && uid !== "local";

// The settings object as the server keeps it (only keys the user has set).
function collectSettings(): Settings {
  const out: Settings = {};
  for (const [key, st] of settingsStores) if (st.raw() != null) out[key] = st.get();
  return out;
}

function scheduleSettingsPush() {
  if (!syncedUser()) return;
  if (settingsTimer) clearTimeout(settingsTimer);
  settingsTimer = setTimeout(() => {
    const body = JSON.stringify(collectSettings());
    enqueue("settings", () =>
      fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body }),
    );
  }, 500);
}

// ---- Session and hydration ----
let hydrated = false;
const hydratedListeners = new Set<() => void>();
const setHydrated = (v: boolean) => {
  hydrated = v;
  hydratedListeners.forEach((l) => l());
};
// False until the signed-in user's data has arrived: lists show "loading",
// not "no receipts".
export const useHydrated = () =>
  useSyncExternalStore(
    (cb) => {
      hydratedListeners.add(cb);
      return () => hydratedListeners.delete(cb);
    },
    () => hydrated,
    () => false,
  );

// Called by SessionProvider once /api/session answered.
export function setStoreUser(nextUid: string | null, nextMode: Mode) {
  mode = nextMode;
  if (nextUid !== uid) {
    uid = nextUid;
    setHydrated(false);
    notifyAll();
  }
  try {
    if (nextUid === "local") localStorage.setItem(UID_KEY, "local");
    else localStorage.removeItem(UID_KEY);
    // Only the signed-in user's copy stays in this browser: another user's
    // (signed in here before, without signing out) is removed.
    const mine = nextUid && nextUid !== "local" ? `u:${nextUid}:` : null;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith("u:") && (!mine || !k.startsWith(mine))) localStorage.removeItem(k);
    }
  } catch {}
}

type ServerReceipt = ParsedReceipt & { id: string; savedAt: string; fileType: string | null };

// Load the user's receipts and settings from the server. For an account the
// server copy replaces the cache. For the local user (no accounts) the
// browser copy stays the list, as before; the server only adds what it knows
// about files (fileType).
export async function hydrate(): Promise<void> {
  if (uid === null) return;
  if (!accounts() || uid === "local") {
    setHydrated(true);
    try {
      const res = await fetch("/api/receipts");
      if (!res.ok) return;
      const types = new Map((await res.json() as ServerReceipt[]).map((r) => [r.id, r.fileType ?? null]));
      const cur = receiptStore.get();
      if (cur.some((r) => types.has(r.id) && r.fileType !== types.get(r.id))) {
        quiet = true;
        receiptStore.set(cur.map((r) => (types.has(r.id) ? { ...r, fileType: types.get(r.id) } : r)));
        quiet = false;
      }
    } catch {}
    return;
  }
  const forUid = uid;
  const [rs, st] = await Promise.all([fetch("/api/receipts"), fetch("/api/settings")]);
  if (!rs.ok || !st.ok) throw new Error("hydrate failed");
  const list = (await rs.json()) as ServerReceipt[];
  const settings = (await st.json()) as Settings;
  if (forUid !== uid) return; // signed out meanwhile
  quiet = true;
  try {
    receiptStore.set(list);
    for (const [key, store] of settingsStores) {
      if (settings[key] !== undefined) store.setQuiet(settings[key]);
      else store.clear();
    }
  } finally {
    quiet = false;
  }
  setHydrated(true);
}

// Signing out: forget everything of this user in this browser.
export function clearUserData() {
  cancelAll();
  if (settingsTimer) clearTimeout(settingsTimer);
  if (uid && uid !== "local") {
    const prefix = `u:${uid}:`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) localStorage.removeItem(k);
    }
  }
  try {
    localStorage.removeItem(UID_KEY);
  } catch {}
  uid = null;
  setHydrated(false);
  notifyAll();
}

// ---- Data from before accounts (plain keys) ----
const LEGACY_KEYS = ["receipts", ...SETTING_KEYS] as const;
// What this browser kept before the user signed in (not for the local user,
// whose data already lives under the plain keys).
export function legacyData(): { receipts: unknown[]; settings: Settings } | null {
  if (uid === null || uid === "local") return null;
  let receipts: unknown[] = [];
  const settings: Record<string, unknown> = {};
  let any = false;
  for (const key of LEGACY_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw == null) continue;
    try {
      const v = JSON.parse(raw);
      if (key === "receipts") {
        if (Array.isArray(v) && v.length) {
          receipts = v;
          any = true;
        }
      } else if (key !== "lang") {
        // The language also lives as a device key (the sign-in page reads it).
        settings[key] = v;
        if (!(Array.isArray(v) && v.length === 0)) any = true;
      }
    } catch {}
  }
  return any ? { receipts, settings } : null;
}
export function clearLegacyData() {
  for (const key of LEGACY_KEYS) if (key !== "lang") localStorage.removeItem(key);
}

// ---- Writes to the server ----
const receiptUrl = (id: string) => `/api/receipts/${encodeURIComponent(id)}`;
function pushReceipt(r: SavedReceipt) {
  const { fileType: _f, ...body } = r;
  void _f;
  const json = JSON.stringify(body);
  return enqueue(`receipt:${r.id}`, () =>
    fetch(receiptUrl(r.id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: json }),
  );
}
function pushDelete(id: string) {
  cancel(`post:${id}`);
  return enqueue(`receipt:${id}`, () => fetch(receiptUrl(id), { method: "DELETE" }));
}

// "Add receipt": the merged copy and its original file (or sample image).
// Resolves to whether the server saved it on the first try (it keeps retrying).
export function postReceipt(id: string, form: () => FormData) {
  return enqueue(
    `post:${id}`,
    () => fetch("/api/receipts", { method: "POST", body: form() }),
    async (res) => {
      const body = (await res.json().catch(() => null)) as { fileType?: string | null } | null;
      if (body && "fileType" in body) {
        quiet = true;
        receiptStore.set(receiptStore.get().map((r) => (r.id === id ? { ...r, fileType: body.fileType ?? null } : r)));
        quiet = false;
      }
    },
  );
}

// ---- Receipts ----
// fileType: the original file's type on the server (null: none).
export type SavedReceipt = ParsedReceipt & { id: string; savedAt: string; fileType?: string | null };
// Receipts saved before categories were merged are read with the new slugs.
const receiptStore = makeStore<SavedReceipt[]>("receipts", [], {
  fix: (list) =>
    list.map((r) =>
      r.lines.some((l) => currentSlug(l.category) !== l.category)
        ? { ...r, lines: r.lines.map((l) => ({ ...l, category: currentSlug(l.category) })) }
        : r,
    ),
});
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
  // Each line keeps the collectible price it was saved under (a later change
  // only re-sorts saved items if Settings says so); a rescan keeps the old one.
  const cut = getCollectibleMinFt();
  const lines = r.lines.map((line, i) => {
    const o = oldByKey.get(lineKey(r.lines, i));
    const l = { ...line, collectibleCutFt: o?.collectibleCutFt ?? line.collectibleCutFt ?? cut };
    if (!o && !deliveredOn) return l;
    const next = { ...l };
    if (o?.edited) Object.assign(next, { category: o.category, edited: true });
    if (o?.kindEdited) Object.assign(next, { kind: o.kind, kindEdited: true, madeValuable: o.madeValuable });
    if (o?.usedEdited) Object.assign(next, { used: o.used, usedEdited: true });
    if (o?.deliveredOn && !next.deliveredOn) next.deliveredOn = o.deliveredOn;
    if (o?.photo) next.photo = o.photo;
    // A free extra typed in by hand survives a rescan too, unless the new
    // scan found a paid one for this product (never count both).
    if (o?.extraWarranty?.source === "manual" && !next.extraWarranty)
      next.extraWarranty = o.extraWarranty;
    return withGuarantee(next, { ...r, deliveredOn });
  });
  const saved: SavedReceipt = { ...r, deliveredOn, lines, id, savedAt: new Date().toISOString(), fileType: old?.fileType ?? null };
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
  pushReceipt(next);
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
  pushReceipt(next);
}

// The Árfigyelő lookup finished after the receipt was already added: copy its
// matches onto the saved lines (paired by printed text, like the scan page).
export function setReceiptMatches(receiptId: string, matched: ParsedReceipt) {
  const all = receiptStore.get();
  const r = all.find((x) => x.id === receiptId);
  if (!r) return;
  const pool = matched.lines.filter((l) => l.match);
  const lines = r.lines.map((l) => {
    if (l.match) return l;
    const k = pool.findIndex((m) => m.rawName === l.rawName);
    if (k < 0) return l;
    const [m] = pool.splice(k, 1);
    return { ...l, match: m.match };
  });
  const next = { ...r, lines, match: matched.match ?? r.match, webPrices: matched.webPrices ?? r.webPrices };
  receiptStore.set(all.map((x) => (x.id === receiptId ? next : x)));
  pushReceipt(next);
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
      : sameLine(l.rawName) === sameLine(r.lines[index].rawName) && l.match ? { ...l, match: pickMatch(l.match, ean) }
      : l,
    ),
    savings: null,
    priceCheck: null,
  };
  receiptStore.set(all.map((x) => (x.id === receiptId ? next : x)));
  pushReceipt(next);
}

// Recompute a line's guarantee after the user changed something on it.
function withGuarantee<L extends SavedReceipt["lines"][number]>(
  l: L,
  r: { date: string; currency: string; deliveredOn?: string | null },
): L {
  const g = guaranteeFor(l, r.date, r.currency, undefined, r.deliveredOn, getGuaranteeOpts());
  return { ...l, guaranteeEnds: g?.ends ?? null, guaranteeType: g?.type ?? null, guaranteeYears: g?.years ?? null };
}

// The user moves one line to another category (and so maybe to the other
// main group); its guarantee date follows the new category.
export function setLineCategory(receiptId: string, index: number, slug: string) {
  updateReceipt(receiptId, (r) => ({
    ...r,
    lines: r.lines.map((l, i) =>
      i !== index || l.extraWarranty?.source === "receipt"
        ? l
        : withGuarantee({ ...l, category: slug, edited: true }, r),
    ),
  }));
}
// The user sets free extra warranty years by hand (from the store or the
// manufacturer). 0 removes it. A paid warranty found on the receipt is never
// overwritten, so it cannot be counted twice.
export function setLineExtraWarranty(
  receiptId: string,
  index: number,
  years: number,
) {
  updateReceipt(receiptId, (r) => ({
    ...r,
    lines: r.lines.map((l, i) =>
      i !== index || l.extraWarranty?.source === "receipt"
        ? l
        : withGuarantee(
            { ...l, extraWarranty: years > 0 ? { years, source: "manual" as const } : null },
            r,
          ),
    ),
  }));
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

  if (empty) pushDelete(receiptId);
  else pushReceipt(next);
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
  return pushDelete(receiptId);
}

export function clearReceipts() {
  for (const r of receiptStore.get()) {
    cancel(`receipt:${r.id}`);
    cancel(`post:${r.id}`);
  }
  receiptStore.set([]);
  starredStore.set([]);
  unstarredStore.set([]);
  starredReceiptStore.set([]);
  unstarredReceiptStore.set([]);
  // Also delete them on the server (only this user's).
  enqueue("receipts:all", () => fetch("/api/receipts", { method: "DELETE" }));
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
const autoStarStore = makeStore<boolean>("autoStar", false);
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
const receiptAutoStarStore = makeStore<boolean>("receiptAutoStar", false);
export const useReceiptAutoStar = receiptAutoStarStore.use;
export const setReceiptAutoStar = receiptAutoStarStore.set;

// The red "Recalled" tag on items that match a product recall: on every list, or off.
const recallMarkStore = makeStore<boolean>("recallMarks", false);
export const useRecallMarks = recallMarkStore.use;
export const setRecallMarks = recallMarkStore.set;

// How item pages open: "compact" (only the essentials) or "detailed". A
// switch on the item page changes it for that visit only.
export type ItemView = "compact" | "detailed";
const itemViewStore = makeStore<ItemView>("itemView", "compact");
export const useItemView = itemViewStore.use;
export const setItemView = itemViewStore.set;
// On (the default): the view follows the screen (phones compact, larger
// screens detailed) and no preference is kept; turning it on clears it.
// Both sync with the account; each device still applies its own screen size.
const itemViewAutoStore = makeStore<boolean>("itemViewAuto", true);
export const useItemViewAuto = itemViewAutoStore.use;
export function setItemViewAuto(on: boolean) {
  itemViewAutoStore.set(on);
  if (on) itemViewStore.set("compact");
}

// ---- Collectibles (F6) ----
// A drink from this price per bottle (stored in HUF) is a collectible.
const collectibleStore = makeStore<number>("collectibleMinFt", DEFAULT_COLLECTIBLE_MIN_FT);
export const useCollectibleMinFt = collectibleStore.use;
export const setCollectibleMinFt = collectibleStore.set;
// The same, outside React (where an item's group is worked out).
export const getCollectibleMinFt = () =>
  typeof window === "undefined" ? DEFAULT_COLLECTIBLE_MIN_FT : collectibleStore.get();
// Whether a drink becomes a collectible by its price at all (off by default),
// and whether a new amount re-sorts saved items too (off: only new scans).
const collectByPriceStore = makeStore<boolean>("collectibleByPrice", false);
export const useCollectByPrice = collectByPriceStore.use;
export const setCollectByPrice = collectByPriceStore.set;
const collectResortStore = makeStore<boolean>("collectibleResort", false);
export const useCollectResort = collectResortStore.use;
export const setCollectResort = collectResortStore.set;
const kindOpts = (byPrice: boolean, minFt: number, resortSaved: boolean): KindOpts => ({
  collectibleMinFt: byPrice ? minFt : Infinity,
  resortSaved,
  rates: FALLBACK_RATES,
});
// The classification settings, outside React and as a hook.
export const getKindOpts = (): KindOpts =>
  typeof window === "undefined"
    ? kindOpts(false, DEFAULT_COLLECTIBLE_MIN_FT, false)
    : kindOpts(collectByPriceStore.get(), collectibleStore.get(), collectResortStore.get());
export function useKindOpts(): KindOpts {
  return kindOpts(useCollectByPrice(), useCollectibleMinFt(), useCollectResort());
}

// Whether a drink moved to Valuables by hand gets the guarantee block too
// (scanned collectibles always do). Off by default.
const collectibleGuaranteeStore = makeStore<boolean>("collectibleGuarantee", false);
export const useCollectibleGuarantee = collectibleGuaranteeStore.use;
export const setCollectibleGuarantee = collectibleGuaranteeStore.set;
export const getCollectibleGuarantee = () =>
  typeof window === "undefined" ? false : collectibleGuaranteeStore.get();
export const getGuaranteeOpts = () => ({ collectibleGuarantee: getCollectibleGuarantee(), kind: getKindOpts() });

// ---- Currency ----
const currencyStore = makeStore<Currency>("currency", "HUF");
export const useCurrency = currencyStore.use;
export const setCurrency = currencyStore.set;

// ---- Language ----
// English unless the user picks Hungarian in Settings.
// Until a language is picked, follow the device: Hungarian if the browser or
// system is set to Hungarian, otherwise English.
const langStore = makeStore<Lang>("lang", "en", {
  deviceFallback: true,
  initial: () => (typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("hu") ? "hu" : "en"),
});
export const useLang = (): Lang => (langStore.use() === "hu" ? "hu" : "en");
export const setLang = langStore.set;

// ---- Sidebar ----
// Section ids the user collapsed; every section is open by default.
const collapsedStore = makeStore<string[]>("sidebarCollapsed", [], { device: true });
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
const recallStore = makeStore<RecallCheck | null>("recallCheck", null, { device: true });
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
const dropStore = makeStore<DropCheck | null>("priceDropCheck", null, { device: true });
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
