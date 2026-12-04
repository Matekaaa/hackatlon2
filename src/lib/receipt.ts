// Shared receipt types, the JSON schema Gemini must follow, and the
// post-processing that is done in code (sum check, category rules, dates).

export const LINE_KINDS = [
  "groceries",
  "tech",
  "sneakers",
  "home",
  "collectibles",
  "other",
] as const;
export type LineKind = (typeof LINE_KINDS)[number];

// What Gemini returns.
export type RawLine = {
  rawName: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  kind: LineKind;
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
  category: string; // slug from src/lib/categories.ts, or "other"
  guaranteeEnds: string | null; // legal guarantee (kellékszavatosság), 2 years
};

export type ParsedReceipt = Omit<RawReceipt, "lines"> & {
  lines: ReceiptLine[];
  linesSum: number;
  sumMatches: boolean;
  source: "gemini" | "mock";
  model?: string;
};

// Items at or above this price go into "Big purchases" whatever their kind.
export const BIG_PURCHASE_FT = 50_000;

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
            description: "Readable product name with brand, if known",
          },
          quantity: { type: "number" },
          unitPrice: { type: "number" },
          lineTotal: {
            type: "number",
            description: "Amount for this line; negative for discounts",
          },
          kind: { type: "string", enum: [...LINE_KINDS] },
        },
        required: [
          "rawName",
          "productName",
          "quantity",
          "unitPrice",
          "lineTotal",
          "kind",
        ],
      },
    },
  },
  required: ["store", "date", "currency", "total", "lines"],
};

export const receiptPrompt = `You read shop receipts, mostly Hungarian.
Return every purchased line, including discount lines (negative lineTotal).
Do not include subtotal, VAT, payment or change lines.
Set kind by product type, not price:
- groceries: food, drinks, toiletries, cleaning products and other consumables
- collectibles: consumables that keep value, e.g. vintage wine with a year, aged whisky ("18 éves")
- tech: electronics, phones, cables, headphones, gadgets
- sneakers: shoes, clothes, bags, accessories
- home: appliances, furniture, tools, household durables
- other: anything else
Use numbers without currency symbols or thousands separators.`;

function addYears(isoDate: string, years: number) {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

export function finishReceipt(
  raw: RawReceipt,
  source: ParsedReceipt["source"],
  model?: string,
): ParsedReceipt {
  const lines = raw.lines.map((l): ReceiptLine => {
    const durable = l.kind !== "groceries" && l.kind !== "other";
    const category =
      durable && l.kind !== "collectibles" && l.lineTotal >= BIG_PURCHASE_FT
        ? "big-purchases"
        : l.kind;
    return {
      ...l,
      category,
      guaranteeEnds: durable ? addYears(raw.date, 2) : null,
    };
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
  total: 256695,
  lines: [
    { rawName: "TS VERNARANCS 1KG", productName: "Tesco blood orange 1 kg", quantity: 1, unitPrice: 899, lineTotal: 899, kind: "groceries" },
    { rawName: "MIZO TEJFOL 20% 330G", productName: "Mizo sour cream 20% 330 g", quantity: 1, unitPrice: 649, lineTotal: 649, kind: "groceries" },
    { rawName: "TS TEJ 2,8% 1L", productName: "Tesco milk 2.8% 1 l", quantity: 1, unitPrice: 389, lineTotal: 389, kind: "groceries" },
    { rawName: "BARNA KENYER 500G", productName: "Brown bread 500 g", quantity: 1, unitPrice: 599, lineTotal: 599, kind: "groceries" },
    { rawName: "GOUDA SAJT 200G", productName: "Gouda cheese 200 g", quantity: 1, unitPrice: 1199, lineTotal: 1199, kind: "groceries" },
    { rawName: "USB-C KABEL 1M", productName: "USB-C cable 1 m", quantity: 1, unitPrice: 2990, lineTotal: 2990, kind: "tech" },
    { rawName: "TOKAJI ASZU 5P 2015 0,5L", productName: "Tokaji Aszú 5 puttonyos 2015, 0.5 l", quantity: 1, unitPrice: 34990, lineTotal: 34990, kind: "collectibles" },
    { rawName: "JBL TUNE FEJHALLGATO", productName: "JBL Tune headphones", quantity: 1, unitPrice: 24990, lineTotal: 24990, kind: "tech" },
    { rawName: "SAMSUNG 55 UHD TV", productName: "Samsung 55\" UHD TV", quantity: 1, unitPrice: 189990, lineTotal: 189990, kind: "tech" },
  ],
};
