// Shared receipt types, the JSON schema Gemini must follow, and the
// post-processing that is done in code (sum check, category rules, dates).

import { categories, categorySlugs, currentSlug } from "./categories.ts";
import {
  guaranteeFor,
  paidWarrantyYears,
  type ExtraWarranty,
  type GuaranteeType,
} from "./warranty.ts";
import { lineKind, type Kind } from "./classify.ts";
import { imList } from "./imList.ts";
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
  // F6: what Gemini read about the product (all optional: older receipts
  // and samples may not have them; src/lib/classify.ts falls back).
  kind?: Kind; // by product type, not price; the user's fix when kindEdited
  drink?: boolean; // wine, champagne, spirits or other alcoholic drink
  vintage?: number | null; // year on the label
  ageYears?: number | null; // age statement ("18 éves")
  imItem?: number; // 10/2024 IM list item (src/lib/imList.ts), 0 = not on it
  used?: boolean; // used, refurbished or B-stock
  madeValuable?: boolean; // the user switched it from Consumables to Valuables
  collectibleCutFt?: number; // the collectible price per bottle when it was saved
};

export type RawReceipt = {
  store: string;
  date: string; // YYYY-MM-DD
  dateFound?: boolean; // false: no date printed (the reader still gives one)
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
  kindEdited?: boolean; // the user fixed the kind (one-tap control)
  usedEdited?: boolean; // the user set "used item"
  deliveredOn?: string | null; // this line's delivery date (rare; see ParsedReceipt)
  photo?: { savedAt: string } | null; // product photo on the server (F7)
  match?: LineMatch | null; // Árfigyelő product (PRD F3); missing on older receipts
};

export type ParsedReceipt = Omit<RawReceipt, "lines"> & {
  lines: ReceiptLine[];
  linesSum: number;
  sumMatches: boolean;
  source: "gemini" | "mock";
  model?: string;
  // The stored reading of a known receipt was used (src/lib/stageReceipt.ts).
  cached?: boolean;
  // Delivery date of an online order: guarantees count from it (F7); the
  // F11 return tracker will reuse it.
  deliveredOn?: string | null;
  // No date on the photo: `date` is today until the user sets it.
  dateMissing?: boolean;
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
    dateFound: { type: "boolean", description: "false when no purchase date is printed anywhere" },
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
          kind: {
            type: "string",
            enum: ["consumable", "durable"],
            description:
              "By product type, not price. consumable = used up (food, drinks including wine and spirits, toiletries, cleaning, medicine, pet food, fuel); durable = kept and used over time (including glasses, thermometers, blood-pressure monitors, leashes, pet beds, art, coins)",
          },
          drink: {
            type: "boolean",
            description: "True for wine, champagne, spirits or any other alcoholic drink",
          },
          vintage: {
            type: "number",
            description: "Vintage year printed on the line (e.g. 2015), else 0",
          },
          ageYears: {
            type: "number",
            description: "Age statement in years ('18 éves', '12 YO'), else 0. 'XO' or 'VSOP' is not an age.",
          },
          imItem: {
            type: "number",
            description: "Number of the item on the mandatory warranty list (see the prompt) this product belongs to, 0 if none",
          },
          used: {
            type: "boolean",
            description: "True only if the receipt says the item is used, refurbished or B-stock ('használt', 'felújított', 'refurbished', 'B-termék')",
          },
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
  required: ["store", "date", "dateFound", "currency", "total", "lines"],
};

export const receiptPrompt = `You read shop receipts, mostly Hungarian.
Return every purchased line, including discount lines (negative lineTotal).
Write productName in English and productNameHu in Hungarian, both readable
and unabbreviated, keeping brand names as they are (e.g. "TS TEJ 2,8% 1L" ->
"Tesco milk 2.8% 1 l" / "Tesco tej 2,8% 1 l").
Do not include subtotal, VAT, payment or change lines.
Fees such as shipping, delivery or packaging are lines too (category other).
"total" is what was actually paid, and the lines must add up to it. If the
printed item prices already include a discount (the discount is only shown for
information), do not also return it as a negative line.
Set category by product type, not price:
${categories.map((c) => `- ${c.slug}: ${c.hint}`).join("\n")}
Set kind by product type, not price: consumable = used up (food, drinks
including wine and spirits, toiletries, cleaning, medicine, pet food, fuel);
durable = kept and used over time (including glasses, thermometers,
blood-pressure monitors, leashes, pet beds, art, coins). Whether a bottle keeps
its value is decided later from its vintage, age and price.
The category must match the kind: consumable lines use ${categories.filter((c) => !c.durable).map((c) => c.slug).join(", ")};
durable lines use ${categories.filter((c) => c.durable).map((c) => c.slug).join(", ")}.
A vintage wine or aged spirit goes in collectibles.
Set drink = true for wine, champagne, spirits and other alcoholic drinks; copy a
vintage year ("2015") into vintage and an age statement ("18 éves", "12 YO") into
ageYears ("XO" is not an age). Set used = true only if the receipt says so
("használt", "felújított", "refurbished", "B-termék").
Set imItem to the number of the item on this Hungarian mandatory warranty list
(10/2024 IM rendelet) that the product belongs to, or 0 if it is on none:
${imList.map((x) => `${x.n}. ${x.hu}`).join("\n")}
A paid extended warranty ("garancia", "kiterjesztett jótállás") is its own line:
category "services", warrantyYears = extra years (months / 12). Every other line has warrantyYears 0.
Use numbers without currency symbols or thousands separators.`;

// One id per receipt, the same in the browser and the server database:
// scanning the same receipt again replaces it.
export const receiptId = (r: { store: string; date: string; total: number }) =>
  `${r.store}|${r.date}|${r.total}`;

// Stable key of a line for its product photo: the printed text plus which
// occurrence of that text it is on the receipt ("HDMI KABEL 2M#0"). Not the
// array index, which shifts when an earlier line is deleted. The text is the
// same after a rescan of the same receipt, so photos survive it, and old
// receipts need no migration. Two identical lines are the same product, so
// if the first is deleted, its photo passing to the second is harmless.
export function lineKey(lines: { rawName: string }[], index: number) {
  const name = lines[index]?.rawName ?? "";
  let n = 0;
  for (let i = 0; i < index; i++) if (lines[i].rawName === name) n++;
  return `${name}#${n}`;
}

// Where a line's product photo lives (GET / PUT / DELETE).
export function photoUrl(receiptId: string, lines: { rawName: string }[], index: number) {
  const bytes = new TextEncoder().encode(lineKey(lines, index));
  const b64 = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `/api/receipts/${encodeURIComponent(receiptId)}/lines/${b64}/photo`;
}

// Do the lines add up to the total? HUF within 2 Ft (cash is rounded to 0
// or 5 Ft), other currencies within 0.02.
export const sumsMatch = (sum: number, total: number, currency: string) =>
  Math.abs(sum - total) <= (currency.toUpperCase() === "HUF" ? 2 : 0.02) + 1e-9;

// What the lines add up to. A paid warranty folded into its product (the
// product carries extraWarranty from the receipt and no separate line covers
// it, as on the big demo sample) still counts towards the total paid.
export function sumLines(lines: { lineTotal: number; coversLine?: number; extraWarranty?: ExtraWarranty | null }[]) {
  const covered = new Set(lines.flatMap((l) => (l.coversLine != null ? [l.coversLine] : [])));
  return lines.reduce(
    (s, l, i) =>
      s + l.lineTotal +
      (l.extraWarranty?.source === "receipt" && !covered.has(i) ? l.extraWarranty.price ?? 0 : 0),
    0,
  );
}

// Lines whose quantity x unit price is not their line total (a misread digit).
export function oddLines(r: { lines: { quantity: number; unitPrice: number; lineTotal: number }[] }): number[] {
  return r.lines.flatMap((l, i) =>
    l.quantity > 0 && l.unitPrice > 0 &&
    Math.abs(l.quantity * l.unitPrice - l.lineTotal) > Math.max(2, Math.abs(l.lineTotal) * 0.01)
      ? [i]
      : [],
  );
}

// Today in Budapest as YYYY-MM-DD.
export const todayBudapest = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Budapest" }).format(now);

export function finishReceipt(
  raw0: RawReceipt,
  source: ParsedReceipt["source"],
  model?: string,
): ParsedReceipt {
  const { dateFound, ...rest } = raw0;
  const missing = dateFound === false;
  const raw: RawReceipt & { dateMissing?: boolean } = missing
    ? { ...rest, date: todayBudapest(), dateMissing: true }
    : rest;
  const lines: ReceiptLine[] = raw.lines.map((l) => {
    const years =
      l.lineTotal > 0
        ? l.warrantyYears || paidWarrantyYears(`${l.rawName} ${l.productName}`)
        : 0;
    const category =
      years > 0
        ? "services" // a paid warranty line: Services & fees
        : categorySlugs.includes(currentSlug(l.category))
          ? currentSlug(l.category)
          : "other";
    return { ...l, category, warrantyYears: years, guaranteeEnds: null };
  });
  attachPaidWarranties(lines, raw);
  for (const l of lines) {
    const g = guaranteeFor(l, raw.date, raw.currency, undefined, (raw as ParsedReceipt).deliveredOn);
    l.guaranteeEnds = g?.ends ?? null;
    l.guaranteeType = g?.type ?? null;
    l.guaranteeYears = g?.years ?? null;
  }
  const kept = dropCountedDiscounts(lines, raw.total);
  const linesSum = sumLines(kept);
  return {
    ...raw,
    lines: kept,
    linesSum,
    sumMatches: sumsMatch(linesSum, raw.total, raw.currency),
    source,
    model,
  };
}

const close = (sum: number, total: number) =>
  Math.abs(sum - total) <= Math.abs(total) * 0.01;

// When the printed prices already include a discount, the model may still
// return the discount as a negative line and the lines no longer add up to the
// total paid. If dropping some negative lines (the fewest possible) makes them
// add up, those discounts were counted twice: leave them out.
export function dropCountedDiscounts(lines: ReceiptLine[], total: number): ReceiptLine[] {
  const sum = lines.reduce((s, l) => s + l.lineTotal, 0);
  if (close(sum, total)) return lines;
  const neg = lines.flatMap((l, i) => (l.lineTotal < 0 ? [i] : []));
  if (neg.length === 0 || neg.length > 8) return lines;
  let best: number[] | null = null;
  for (let mask = 1; mask < 1 << neg.length; mask++) {
    const drop = neg.filter((_, b) => mask & (1 << b));
    if (best && drop.length >= best.length) continue;
    const rest = sum - drop.reduce((s, i) => s + lines[i].lineTotal, 0);
    if (close(rest, total)) best = drop;
  }
  if (!best) return lines;
  const out = new Set(best);
  // Lines that point at another line (paid warranties) keep pointing at it.
  const shift = (i: number) => i - [...out].filter((o) => o < i).length;
  return lines
    .filter((_, i) => !out.has(i))
    .map((l) => (l.coversLine != null ? { ...l, coversLine: shift(l.coversLine) } : l));
}

// A paid warranty line covers the durable product printed just above it
// (that is how tills print it); failing that, the dearest durable product.
function attachPaidWarranties(lines: ReceiptLine[], r: { date: string; currency: string }) {
  const isProduct = (l: ReceiptLine) =>
    !l.warrantyYears &&
    l.lineTotal > 0 &&
    l.coversLine == null &&
    lineKind(l, r).kind === "durable";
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
    { rawName: "TS VERNARANCS 1KG", productName: "Tesco blood orange 1 kg", productNameHu: "Tesco vérnarancs 1 kg", quantity: 1, unitPrice: 899, lineTotal: 899, category: "groceries", kind: "consumable", imItem: 0 },
    { rawName: "MIZO TEJFOL 20% 330G", productName: "Mizo sour cream 20% 330 g", productNameHu: "Mizo tejföl 20% 330 g", quantity: 1, unitPrice: 649, lineTotal: 649, category: "groceries", kind: "consumable", imItem: 0 },
    { rawName: "TS TEJ 2,8% 1L", productName: "Tesco milk 2.8% 1 l", productNameHu: "Tesco tej 2,8% 1 l", quantity: 1, unitPrice: 389, lineTotal: 389, category: "groceries", kind: "consumable", imItem: 0 },
    { rawName: "BARNA KENYER 500G", productName: "Brown bread 500 g", productNameHu: "Barna kenyér 500 g", quantity: 1, unitPrice: 599, lineTotal: 599, category: "groceries", kind: "consumable", imItem: 0 },
    { rawName: "LENOVO IDEAPAD 5 15", productName: "Lenovo IdeaPad 5 15\" laptop", productNameHu: "Lenovo IdeaPad 5 15\" laptop", quantity: 1, unitPrice: 279990, lineTotal: 279990, category: "tech", kind: "durable", imItem: 16 },
    { rawName: "TOKAJI ASZU 5P 2015 0,5L", productName: "Tokaji Aszú 5 puttonyos 2015, 0.5 l", productNameHu: "Tokaji Aszú 5 puttonyos 2015, 0,5 l", quantity: 1, unitPrice: 34990, lineTotal: 34990, category: "collectibles", kind: "consumable", drink: true, vintage: 2015, imItem: 0 },
    { rawName: "JBL TUNE FEJHALLGATO", productName: "JBL Tune headphones", productNameHu: "JBL Tune fejhallgató", quantity: 1, unitPrice: 24990, lineTotal: 24990, category: "tech", kind: "durable", imItem: 15 },
    { rawName: "SAMSUNG 65 QLED TV", productName: "Samsung 65\" QLED TV", productNameHu: "Samsung 65\" QLED tévé", quantity: 1, unitPrice: 329990, lineTotal: 329990, category: "tech", kind: "durable", imItem: 15 },
    { rawName: "GARANCIA +3 EV", productName: "Extended warranty +3 years", productNameHu: "Kiterjesztett garancia +3 év", quantity: 1, unitPrice: 39990, lineTotal: 39990, category: "other", warrantyYears: 3, kind: "consumable", imItem: 0 },
    { rawName: "NIKE AIR MAX 90 42", productName: "Nike Air Max 90, size 42", productNameHu: "Nike Air Max 90, 42-es méret", quantity: 1, unitPrice: 54990, lineTotal: 54990, category: "fashion", kind: "durable", imItem: 0 },
    { rawName: "LEGO CITY 60380", productName: "LEGO City 60380", productNameHu: "LEGO City 60380", quantity: 1, unitPrice: 12990, lineTotal: 12990, category: "entertainment", kind: "durable", imItem: 0 },
    { rawName: "PEDIGREE ADULT 2KG", productName: "Pedigree adult dog food 2 kg", productNameHu: "Pedigree felnőtt kutyatáp 2 kg", quantity: 1, unitPrice: 2490, lineTotal: 2490, category: "pets", kind: "consumable", imItem: 0 },
  ],
};
