// Compares the user's products with recall alerts by plain text rules:
// 1. the same barcode (EAN), or
// 2. the brand appears in the product name AND either a model number of the
//    alert appears too, or most words of the alert's product name do.
// A brand alone is never enough (one Nivea alert must not flag every Nivea).

import type { MatchReason, RecallAlert, RecallHit, RecallItem } from "./types.ts";

export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const compact = (s: string) => norm(s).replace(/ /g, "");

const STOP = new Set(
  "the and for with from pack set new pour avec les des une und mit der die das fur von per".split(" "),
);

// Barcodes are sometimes run together ("80536...80536..."): cut those into EANs.
export function barcodes(s: string): string[] {
  const out: string[] = [];
  for (const part of s.split(/[^0-9]+/)) {
    if (part.length >= 8 && part.length <= 14) out.push(part);
    else if (part.length > 14 && part.length % 13 === 0)
      for (let i = 0; i < part.length; i += 13) out.push(part.slice(i, i + 13));
  }
  return out;
}

const eanKey = (s: string) => s.replace(/^0+/, "");

// Model numbers: pieces of the model field that hold a digit, e.g. "KTF - 310" -> "ktf310".
export function modelCodes(model: string): string[] {
  return model
    .split(/[,;/()]+|\s{2,}/)
    .map(compact)
    .filter((c) => (c.length >= 4 && /\d/.test(c) && /[a-z]/.test(c)) || /^\d{5,}$/.test(c));
}

const nameWords = (s: string) =>
  [...new Set(norm(s).split(" "))].filter((w) => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w));

export function matchAlert(item: RecallItem, a: RecallAlert): MatchReason | null {
  if (item.ean && barcodes(a.barcode).some((b) => eanKey(b) === eanKey(item.ean!))) return "barcode";
  const brand = norm(a.brand);
  if (brand.length < 2) return null;
  const text = ` ${norm(item.names.join(" "))} `;
  if (!text.includes(` ${brand} `)) return null;
  const flat = text.replace(/ /g, "");
  const brandFlat = brand.replace(/ /g, "");
  if (modelCodes(a.model).some((c) => c !== brandFlat && flat.includes(c))) return "model";
  const words = nameWords(a.name).filter((w) => !brand.split(" ").includes(w));
  const found = words.filter((w) => text.includes(` ${w} `)).length;
  if (found >= 2 && (found >= 3 || found / words.length >= 0.5)) return "name";
  return null;
}

export function findRecalls(items: RecallItem[], alerts: RecallAlert[]): RecallHit[] {
  const hits: RecallHit[] = [];
  for (const item of items)
    for (const alert of alerts) {
      const reason = matchAlert(item, alert);
      if (reason) hits.push({ key: item.key, alert, reason });
    }
  return hits;
}
