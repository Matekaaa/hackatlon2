// Product recalls (EU Safety Gate). No AI: alerts are parsed from the official
// weekly XML reports and compared with the user's products by plain text rules.

// The texts the Commission publishes in each language.
export type AlertText = {
  category: string;
  product: string; // kind of product, e.g. "Face cream"
  risk: string; // risk type, e.g. "Chemical"
  level: string; // e.g. "Serious risk"
  danger: string;
  measures: string;
};

export type RecallAlert = {
  id: string; // case number, e.g. SR/03529/26
  date: string; // YYYY-MM-DD
  url: string; // the official alert page
  brand: string;
  name: string;
  model: string;
  barcode: string;
  batch: string;
  image?: string;
  en: AlertText;
  hu: AlertText;
};

// One of the user's products, as sent for checking.
export type RecallItem = {
  key: string; // itemKey(receiptId, index)
  names: string[]; // English and Hungarian name, printed text, matched product
  ean?: string | null;
};

export type MatchReason = "barcode" | "model" | "name";

export type RecallHit = { key: string; alert: RecallAlert; reason: MatchReason };

export type RecallInfo = {
  source: "live" | "cache" | "snapshot";
  fetchedAt: string | null; // when the alerts were downloaded
  weeks: number; // weekly reports covered
  alerts: number;
};

export type RecallResult = { hits: RecallHit[]; info: RecallInfo };
