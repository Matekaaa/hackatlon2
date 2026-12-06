// A user's settings and choices (stars, thresholds, language, dismissed
// alerts...), kept in their account (user_settings.data) and cached in the
// browser by src/lib/store.ts. Only these keys, with these types, are stored.

import { CURRENCIES } from "./currency.ts";

export type SettingType = "string[]" | "number" | "boolean" | "lang" | "currency" | "itemView";

export const SETTING_TYPES = {
  starred: "string[]",
  unstarred: "string[]",
  starredReceipts: "string[]",
  unstarredReceipts: "string[]",
  bigPurchaseThreshold: "number",
  autoStar: "boolean",
  autoStarExpiring: "boolean",
  receiptAutoStarThreshold: "number",
  receiptAutoStar: "boolean",
  collectibleMinFt: "number",
  collectibleGuarantee: "boolean",
  collectibleByPrice: "boolean",
  collectibleResort: "boolean",
  itemView: "itemView",
  itemViewAuto: "boolean",
  currency: "currency",
  lang: "lang",
  recallDismissed: "string[]",
  priceDropDismissed: "string[]",
  priceWatch: "string[]",
  priceDropNotify: "boolean",
  priceDropConsumables: "boolean",
  priceDropNotified: "string[]",
} as const satisfies Record<string, SettingType>;

export type SettingKey = keyof typeof SETTING_TYPES;
export const SETTING_KEYS = Object.keys(SETTING_TYPES) as SettingKey[];
export type Settings = Partial<Record<SettingKey, unknown>>;

export const MAX_SETTINGS_BYTES = 64 * 1024;
const CURRENCY_SET = new Set<string>(CURRENCIES);

function valid(type: SettingType, v: unknown): boolean {
  switch (type) {
    case "string[]":
      return Array.isArray(v) && v.length <= 5000 && v.every((x) => typeof x === "string" && x.length <= 500);
    case "number":
      return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e12;
    case "boolean":
      return typeof v === "boolean";
    case "lang":
      return v === "en" || v === "hu";
    case "currency":
      return typeof v === "string" && CURRENCY_SET.has(v);
    case "itemView":
      return v === "compact" || v === "detailed";
  }
}

// Known keys with the right type only; everything else is dropped.
export function validateSettings(input: unknown): Settings {
  const out: Settings = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const key of SETTING_KEYS) {
    const v = (input as Record<string, unknown>)[key];
    if (v !== undefined && valid(SETTING_TYPES[key], v)) out[key] = v;
  }
  return out;
}

// Moving a browser's old settings into an account: a key the account already
// has is never overwritten; only missing keys are filled in.
export function mergeSettings(account: Settings, incoming: Settings): Settings {
  const out: Settings = { ...account };
  for (const key of SETTING_KEYS) {
    if (out[key] === undefined && incoming[key] !== undefined) out[key] = incoming[key];
  }
  return out;
}
