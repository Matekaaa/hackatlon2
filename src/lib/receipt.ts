// Shared receipt types, the JSON schema Gemini must follow, and the
// post-processing that is done in code (sum check, category rules, dates).

import { categories, categorySlugs, currentSlug } from "./categories";
import {
  guaranteeFor,
  paidWarrantyYears,
  type ExtraWarranty,
  type GuaranteeType,
} from "./warranty";
import type { LineMatch, MatchInfo } from "./match/types";
import type { PriceCheck, SavingsReport, WebPrice } from "./savings/types";

// What Gemini returns.
export type RawLine = {
  rawName: string;
  productName: string; // English
  productNameHu?: string; // Hungarian; missing on receipts saved before it existed
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  category: string; // slug from src/lib/categories.ts
  warrantyYears?: number; // > 0 only on a paid extended-warranty line
};

export type RawReceipt = {
  store: string;
  date: string; // YYYY-MM-DD
  currency: string;
  total: number;
  lines: RawLine[];
};

// What the API sends to the page.
export type ReceiptLine = RawLine & {
  guaranteeEnds: string | null; // see src/lib/warranty.ts
  guaranteeType?: GuaranteeType | null; // missing on receipts saved before it existed
  guaranteeYears?: number | null;
  extraWarranty?: ExtraWarranty | null; // paid on the receipt or added by hand
  coversLine?: number; // on a paid warranty line: index of the product it covers
  edited?: boolean; // the user changed the category
  match?: LineMatch | null; // Árfigyelő product (PRD F3); missing on older receipts
};

export type ParsedReceipt = Omit<RawReceipt, "lines"> & {
  lines: ReceiptLine[];
  linesSum: number;
  sumMatches: boolean;
  source: "gemini" | "mock";
  model?: string;
  // Set once at least one line was compared with Árfigyelő prices (PRD F5).
  // The receipts ledger sums `overpaid` over checked ones.
  priceCheck?: PriceCheck | null;
  // The full savings report (per-line reasons); missing on older receipts.
  savings?: SavingsReport | null;
  // Web prices for lines with no Árfigyelő match (F5b); undefined: not looked up yet.
  webPrices?: WebPrice[];
  // Set once the lines were matched to Árfigyelő products (PRD F3).
  match?: MatchInfo | null;
};

export const receiptJsonSchema = {
  type: "object",
  properties: {
    store: { type: "string", description: "Chain brand if the receipt shows one anywhere (e.g. SPAR from www.spar.hu, even when a franchise company is printed on top), else the store name" },
    date: { type: "string", description: "Purchase date as YYYY-MM-DD" },
    currency: { type: "string", description: "ISO code, usually HUF" },
    total: { type: "number", description: "Grand total paid" },
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          rawName: {
            type: "string",
            description: "Line text exactly as printed on the receipt",
          },
          productName: {
            type: "string",
            description:
              "Readable product name in English, with brand, if known",
          },
          productNameHu: {
            type: "string",
            description:
              "The same readable product name in Hungarian, with brand, if known",
          },
          quantity: { type: "number" },
          unitPrice: { type: "number" },
          lineTotal: {
            type: "number",
            description: "Amount for this line; negative for discounts",
          },
          category: { type: "string", enum: categorySlugs },
          warrantyYears: {
            type: "number",
            description:
              "Only if this line is itself a paid extended warranty or guarantee (e.g. 'GARANCIA +2 EV', 'Kiterjesztett garancia 36 ho'): the extra years it buys. 0 for every other line.",
          },
        },
        required: [
          "rawName",
          "productName",
          "productNameHu",
          "quantity",
          "unitPrice",
          "lineTotal",
          "category",
        ],
      },
    },
  },
  required: ["store", "date", "currency", "total", "lines"],
};

export const receiptPrompt = `You read shop receipts, mostly Hungarian.
Return every purchased line, including discount lines (negative lineTotal).
Write productName in English and productNameHu in Hungarian, both readable
and unabbreviated, keeping brand names as they are (e.g. "TS TEJ 2,8% 1L" ->
"Tesco milk 2.8% 1 l" / "Tesco tej 2,8% 1 l").
Do not include subtotal, VAT, payment or change lines.
Set category by product type, not price:
${categories.map((c) => `- ${c.slug}: ${c.hint}`).join("\n")}
A paid extended warranty ("garancia", "kiterjesztett jótállás") is its own line:
category "other", warrantyYears = extra years (months / 12). Every other line has warrantyYears 0.
Use numbers without currency symbols or thousands separators.`;

// One id per receipt, the same in the browser and the server database:
// scanning the same receipt again replaces it.
export const receiptId = (r: { store: string; date: string; total: number }) =>
  `${r.store}|${r.date}|${r.total}`;

export function finishReceipt(
  raw: RawReceipt,
  source: ParsedReceipt["source"],
  model?: string,
): ParsedReceipt {
  const lines: ReceiptLine[] = raw.lines.map((l) => {
    const years =
      l.lineTotal > 0
        ? l.warrantyYears || paidWarrantyYears(`${l.rawName} ${l.productName}`)
        : 0;
    const category =
      years > 0
        ? "other"
        : categorySlugs.includes(currentSlug(l.category))
          ? currentSlug(l.category)
          : "other";
    return { ...l, category, warrantyYears: years, guaranteeEnds: null };
  });
  attachPaidWarranties(lines);
  for (const l of lines) {
    const g = guaranteeFor(l, raw.date, raw.currency);
    l.guaranteeEnds = g?.ends ?? null;
    l.guaranteeType = g?.type ?? null;
    l.guaranteeYears = g?.years ?? null;
  }
  const linesSum = lines.reduce((s, l) => s + l.lineTotal, 0);
  return {
    ...raw,
    lines,
    linesSum,
    sumMatches: Math.abs(linesSum - raw.total) <= Math.abs(raw.total) * 0.01,
    source,
    model,
  };
}

// A paid warranty line covers the durable product printed just above it
// (that is how tills print it); failing that, the dearest durable product.
function attachPaidWarranties(lines: ReceiptLine[]) {
  const isProduct = (l: ReceiptLine) =>
    !l.warrantyYears &&
    l.lineTotal > 0 &&
    !!categories.find((c) => c.slug === l.category)?.durable;
  lines.forEach((w, i) => {
    if (!w.warrantyYears) return;
    let target = -1;
    for (let j = i - 1; j >= 0 && target < 0; j--)
      if (isProduct(lines[j])) target = j;
    if (target < 0)
      lines.forEach((l, j) => {
        if (isProduct(l) && (target < 0 || l.unitPrice > lines[target].unitPrice))
          target = j;
      });
    if (target < 0) return;
    w.coversLine = target;
    const prev = lines[target].extraWarranty;
    lines[target].extraWarranty = {
      years: (prev?.years ?? 0) + w.warrantyYears,
      source: "receipt",
      price: (prev?.price ?? 0) + w.lineTotal,
    };
  });
}

// The first sample receipt (public/sample-receipt.png), as Gemini should read
// it; the others are in src/lib/samples.ts. Bought three years before the
// demo: the 2-year guarantees have expired, the laptop's 3-year mandatory
// warranty runs out within weeks (red !), and the TV's 3 + 3 paid years are
// green.
export const sampleReceipt: RawReceipt = {
  store: "Tesco Hipermarket Budaörs",
  date: "2023-12-20",
  currency: "HUF",
  total: 782956,
  lines: [
    { rawName: "TS VERNARANCS 1KG", productName: "Tesco blood orange 1 kg", productNameHu: "Tesco vérnarancs 1 kg", quantity: 1, unitPrice: 899, lineTotal: 899, category: "groceries" },
    { rawName: "MIZO TEJFOL 20% 330G", productName: "Mizo sour cream 20% 330 g", productNameHu: "Mizo tejföl 20% 330 g", quantity: 1, unitPrice: 649, lineTotal: 649, category: "groceries" },
    { rawName: "TS TEJ 2,8% 1L", productName: "Tesco milk 2.8% 1 l", productNameHu: "Tesco tej 2,8% 1 l", quantity: 1, unitPrice: 389, lineTotal: 389, category: "groceries" },
    { rawName: "BARNA KENYER 500G", productName: "Brown bread 500 g", productNameHu: "Barna kenyér 500 g", quantity: 1, unitPrice: 599, lineTotal: 599, category: "groceries" },
    { rawName: "LENOVO IDEAPAD 5 15", productName: "Lenovo IdeaPad 5 15\" laptop", productNameHu: "Lenovo IdeaPad 5 15\" laptop", quantity: 1, unitPrice: 279990, lineTotal: 279990, category: "tech" },
    { rawName: "TOKAJI ASZU 5P 2015 0,5L", productName: "Tokaji Aszú 5 puttonyos 2015, 0.5 l", productNameHu: "Tokaji Aszú 5 puttonyos 2015, 0,5 l", quantity: 1, unitPrice: 34990, lineTotal: 34990, category: "collectibles" },
    { rawName: "JBL TUNE FEJHALLGATO", productName: "JBL Tune headphones", productNameHu: "JBL Tune fejhallgató", quantity: 1, unitPrice: 24990, lineTotal: 24990, category: "tech" },
    { rawName: "SAMSUNG 65 QLED TV", productName: "Samsung 65\" QLED TV", productNameHu: "Samsung 65\" QLED tévé", quantity: 1, unitPrice: 329990, lineTotal: 329990, category: "tech" },
    { rawName: "GARANCIA +3 EV", productName: "Extended warranty +3 years", productNameHu: "Kiterjesztett garancia +3 év", quantity: 1, unitPrice: 39990, lineTotal: 39990, category: "other", warrantyYears: 3 },
    { rawName: "NIKE AIR MAX 90 42", productName: "Nike Air Max 90, size 42", productNameHu: "Nike Air Max 90, 42-es méret", quantity: 1, unitPrice: 54990, lineTotal: 54990, category: "fashion" },
    { rawName: "LEGO CITY 60380", productName: "LEGO City 60380", productNameHu: "LEGO City 60380", quantity: 1, unitPrice: 12990, lineTotal: 12990, category: "entertainment" },
    { rawName: "PEDIGREE ADULT 2KG", productName: "Pedigree adult dog food 2 kg", productNameHu: "Pedigree felnőtt kutyatáp 2 kg", quantity: 1, unitPrice: 2490, lineTotal: 2490, category: "pets" },
  ],
};
