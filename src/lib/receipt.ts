// Shared receipt types, the JSON schema Gemini must follow, and the
// post-processing that is done in code (sum check, category rules, dates).

import { categories, categorySlugs } from "./categories";

// What Gemini returns.
export type RawLine = {
  rawName: string;
  productName: string; // English
  productNameHu?: string; // Hungarian; missing on receipts saved before it existed
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  category: string; // slug from src/lib/categories.ts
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
  guaranteeEnds: string | null; // legal guarantee (kellékszavatosság), 2 years
  edited?: boolean; // the user changed the category
};

export type ParsedReceipt = Omit<RawReceipt, "lines"> & {
  lines: ReceiptLine[];
  linesSum: number;
  sumMatches: boolean;
  source: "gemini" | "mock";
  model?: string;
};

export const receiptJsonSchema = {
  type: "object",
  properties: {
    store: { type: "string", description: "Store or chain name" },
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
Use numbers without currency symbols or thousands separators.`;

function addYears(isoDate: string, years: number) {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

// Durable categories get a 2-year legal guarantee from the purchase date.
export function guaranteeFor(category: string, date: string) {
  return categories.find((c) => c.slug === category)?.durable
    ? addYears(date, 2)
    : null;
}

export function finishReceipt(
  raw: RawReceipt,
  source: ParsedReceipt["source"],
  model?: string,
): ParsedReceipt {
  const lines = raw.lines.map((l): ReceiptLine => {
    const category = categorySlugs.includes(l.category) ? l.category : "other";
    return { ...l, category, guaranteeEnds: guaranteeFor(category, raw.date) };
  });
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

// The sample receipt in public/sample-receipt.png, as Gemini should read it.
// Used when no GEMINI_API_KEY is set, and labelled as a mock on screen.
export const sampleReceipt: RawReceipt = {
  store: "Tesco Hipermarket Budaörs",
  date: "2026-12-04",
  currency: "HUF",
  total: 327165,
  lines: [
    { rawName: "TS VERNARANCS 1KG", productName: "Tesco blood orange 1 kg", productNameHu: "Tesco vérnarancs 1 kg", quantity: 1, unitPrice: 899, lineTotal: 899, category: "groceries" },
    { rawName: "MIZO TEJFOL 20% 330G", productName: "Mizo sour cream 20% 330 g", productNameHu: "Mizo tejföl 20% 330 g", quantity: 1, unitPrice: 649, lineTotal: 649, category: "groceries" },
    { rawName: "TS TEJ 2,8% 1L", productName: "Tesco milk 2.8% 1 l", productNameHu: "Tesco tej 2,8% 1 l", quantity: 1, unitPrice: 389, lineTotal: 389, category: "groceries" },
    { rawName: "BARNA KENYER 500G", productName: "Brown bread 500 g", productNameHu: "Barna kenyér 500 g", quantity: 1, unitPrice: 599, lineTotal: 599, category: "groceries" },
    { rawName: "GOUDA SAJT 200G", productName: "Gouda cheese 200 g", productNameHu: "Gouda sajt 200 g", quantity: 1, unitPrice: 1199, lineTotal: 1199, category: "groceries" },
    { rawName: "USB-C KABEL 1M", productName: "USB-C cable 1 m", productNameHu: "USB-C kábel 1 m", quantity: 1, unitPrice: 2990, lineTotal: 2990, category: "tech" },
    { rawName: "TOKAJI ASZU 5P 2015 0,5L", productName: "Tokaji Aszú 5 puttonyos 2015, 0.5 l", productNameHu: "Tokaji Aszú 5 puttonyos 2015, 0,5 l", quantity: 1, unitPrice: 34990, lineTotal: 34990, category: "collectibles" },
    { rawName: "JBL TUNE FEJHALLGATO", productName: "JBL Tune headphones", productNameHu: "JBL Tune fejhallgató", quantity: 1, unitPrice: 24990, lineTotal: 24990, category: "tech" },
    { rawName: "SAMSUNG 55 UHD TV", productName: "Samsung 55\" UHD TV", productNameHu: "Samsung 55\" UHD tévé", quantity: 1, unitPrice: 189990, lineTotal: 189990, category: "tech" },
    { rawName: "NIKE AIR MAX 90 42", productName: "Nike Air Max 90, size 42", productNameHu: "Nike Air Max 90, 42-es méret", quantity: 1, unitPrice: 54990, lineTotal: 54990, category: "fashion" },
    { rawName: "LEGO CITY 60380", productName: "LEGO City 60380", productNameHu: "LEGO City 60380", quantity: 1, unitPrice: 12990, lineTotal: 12990, category: "kids" },
    { rawName: "PEDIGREE ADULT 2KG", productName: "Pedigree adult dog food 2 kg", productNameHu: "Pedigree felnőtt kutyatáp 2 kg", quantity: 1, unitPrice: 2490, lineTotal: 2490, category: "pets" },
  ],
};
