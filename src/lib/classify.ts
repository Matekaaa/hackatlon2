// PRD F6: is a receipt line used up (consumable: the Consumables group), kept
// (durable: a digital twin with guarantee dates, the Valuables group) or a
// drink that keeps its value ("collectible": also a Valuables twin, with proof
// of value instead of guarantees)? The user only picks between the two groups;
// a drink moved to Valuables becomes the collectible kind. Pure functions, run at read time, so changing the collectible
// amount in Settings re-sorts saved items at once.
//
// Gemini only reads the receipt: the product type (`kind`), whether it is an
// alcoholic drink, a vintage or age statement, the IM list item and "used".
// Which drink counts as a collectible is decided here, by these rules:
// - an age statement of at least AGE_MIN_YEARS ("18 éves", "12 YO"), or
// - a vintage at least VINTAGE_MIN_AGE years before the purchase, or
// - one bottle costs at least the collectible amount (Settings, 30,000 Ft).
// Gemini's own "collectible" on a drink is only taken as "this is a drink":
// the rule above still decides. On anything else it means "durable".

import { getCategory } from "./categories.ts";
import { convert, FALLBACK_RATES, type Rates } from "./currency.ts";

export type Kind = "consumable" | "durable" | "collectible";
export type KindWhy =
  | "user" // the user fixed it with the one-tap control
  | "type" // the product type (Gemini, or the category on old receipts)
  | "category" // a drink in the old "collectibles" category
  | "vintage"
  | "age"
  | "price"
  | "not_product"; // paid warranty, deposit, discount: never a twin

// The PRD's literal rule counts any vintage. Nearly every wine label carries
// a year, so an everyday 2022 wine bought in 2023 would be a "collectible":
// the default asks for 5 years of age. Set to 0 to follow the PRD literally.
export const VINTAGE_MIN_AGE = 5;
export const AGE_MIN_YEARS = 10;
export const DEFAULT_COLLECTIBLE_MIN_FT = 30_000;

// What the classification reads from a line (all optional except the basics,
// so receipts saved before F6 still work).
export type KindLine = {
  rawName: string;
  productName?: string;
  productNameHu?: string;
  category: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  warrantyYears?: number;
  coversLine?: number;
  kind?: Kind;
  kindEdited?: boolean;
  drink?: boolean;
  vintage?: number | null;
  ageYears?: number | null;
  collectibleCutFt?: number; // the collectible price in effect when it was saved
};

export type KindOpts = {
  // HUF; Infinity when the price rule is off in Settings.
  collectibleMinFt?: number;
  // Compare saved lines with today's amount, not the one they were saved under.
  resortSaved?: boolean;
  vintageMinAge?: number;
  rates?: Rates;
};

export type KindResult = {
  kind: Kind;
  why: KindWhy;
  vintage?: number; // collectibles: year on the label, when known
  ageYears?: number; // collectibles: age statement, when known
};

const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const texts = (l: KindLine) =>
  fold(`${l.rawName} ${l.productName ?? ""} ${l.productNameHu ?? ""}`);

// Wine and spirits words (accents folded). Beer is left out on purpose.
const DRINK_RE =
  /\b(?:\w*bor|wine|champagne|pezsgo|prosecco|cava|whiske?y|scotch|bourbon|cognac|konyak|brandy|armagnac|calvados|palinka|vodka|rum|gin|likor|liqueur|grappa|tequila|tokaji|aszu|szamorodni|sherry|porto?)\b/;
const NOT_PRODUCT_RE = /betetdij|betet\b|deposit|visszavalt|\bdrs\b|kedvezm|engedm|kupon|discount|szallitas|szallitasi|szallitasi dij|postakoltseg|postadij|kezelesi|csomagolasi|futar|shipping|delivery|postage|handling|packaging|surcharge|service fee|\bfee\b/;

export const looksLikeDrink = (l: KindLine) => DRINK_RE.test(texts(l));

// A 4-digit year on the label, from 1900 to the purchase year.
// 0 means the user cleared it: the label is not read again.
export function vintageOf(l: KindLine, purchaseYear: number): number | null {
  if (l.vintage === 0) return null;
  if (l.vintage && l.vintage >= 1900 && l.vintage <= purchaseYear) return l.vintage;
  for (const m of texts(l).matchAll(/(?<![\d.,])(19\d\d|20\d\d)(?![\d.,])/g)) {
    const y = Number(m[1]);
    if (y >= 1900 && y <= purchaseYear) return y;
  }
  return null;
}

// An age statement: "18 éves", "12 years", "12 YO", "12yo". "XO" is not one.
export function ageOf(l: KindLine): number | null {
  if (l.ageYears === 0) return null; // cleared by the user
  if (l.ageYears && l.ageYears > 0) return l.ageYears;
  const m = texts(l).match(/\b(\d{1,2})\s*(?:eves|years?|yrs?|yo|y\.o\.)(?![a-z])/);
  return m ? Number(m[1]) : null;
}

const unitHuf = (l: KindLine, currency: string, rates: Rates) => {
  const unit = l.unitPrice || l.lineTotal / (l.quantity || 1);
  return convert(unit, currency || "HUF", "HUF", rates);
};

export const isNotProduct = (l: KindLine) =>
  l.lineTotal <= 0 ||
  (l.warrantyYears ?? 0) > 0 ||
  l.coversLine != null ||
  NOT_PRODUCT_RE.test(fold(l.rawName));

// A collectible's vintage and age, whatever made it one (a price, the user),
// so its proof card shows both when the label has them.
function withProof(r: KindResult, l: KindLine, receipt: { date: string }): KindResult {
  const year = Number(receipt.date.slice(0, 4)) || new Date().getFullYear();
  const vintage = r.vintage ?? vintageOf(l, year);
  const age = r.ageYears ?? ageOf(l);
  return { ...r, ...(vintage != null ? { vintage } : {}), ...(age != null ? { ageYears: age } : {}) };
}

// The collectible rule for a drink. Returns null when none applies.
function collectibleWhy(
  l: KindLine,
  receipt: { date: string; currency: string },
  opts: KindOpts,
): KindResult | null {
  const year = Number(receipt.date.slice(0, 4)) || new Date().getFullYear();
  const age = ageOf(l);
  if (age != null && age >= AGE_MIN_YEARS)
    return { kind: "collectible", why: "age", ageYears: age };
  const vintage = vintageOf(l, year);
  if (vintage != null && year - vintage >= (opts.vintageMinAge ?? VINTAGE_MIN_AGE))
    return { kind: "collectible", why: "vintage", vintage };
  const now = opts.collectibleMinFt ?? DEFAULT_COLLECTIBLE_MIN_FT;
  if (!Number.isFinite(now)) return null; // price rule off
  // A saved line keeps the amount it was saved under, unless Settings says
  // to re-sort saved items too.
  const minFt = opts.resortSaved || l.collectibleCutFt == null ? now : l.collectibleCutFt;
  if (unitHuf(l, receipt.currency, opts.rates ?? FALLBACK_RATES) >= minFt)
    return { kind: "collectible", why: "price" };
  return null;
}

export function lineKind(
  l: KindLine,
  receipt: { date: string; currency: string },
  opts: KindOpts = {},
): KindResult {
  // Paid warranties, deposits and discounts never get their own twin.
  if (isNotProduct(l)) return { kind: "consumable", why: "not_product" };

  const category = getCategory(l.category);
  const oldCollectibles = l.category === "collectibles";
  const drink =
    !!l.drink ||
    ((l.category === "groceries" || oldCollectibles || l.kind === "collectible") &&
      looksLikeDrink(l));

  if (l.kindEdited && l.kind) {
    if (l.kind === "consumable") return { kind: "consumable", why: "user" };
    if (!drink) return { kind: "durable", why: "user" };
    return withProof({ kind: "collectible", why: "user" }, l, receipt);
  }

  let base: Kind;
  if (l.kind === "durable") base = "durable";
  else if (l.kind === "consumable" || l.kind === "collectible")
    base = drink ? "consumable" : l.kind === "collectible" ? "durable" : "consumable";
  // No answer from Gemini (old receipt or mock): from the category.
  else if (oldCollectibles) base = drink ? "consumable" : "durable";
  else base = category?.durable ? "durable" : "consumable";

  if (base === "consumable" && drink) {
    const c = collectibleWhy(l, receipt, opts);
    if (c) return withProof(c, l, receipt);
    // A drink saved in the old "collectibles" category without a kind.
    if (oldCollectibles && !l.kind) return withProof({ kind: "collectible", why: "category" }, l, receipt);
  }
  return { kind: base, why: "type" };
}

// Does this line get a digital twin (F7)? Used by the F10 inventory later.
export const isTwin = (
  l: KindLine,
  receipt: { date: string; currency: string },
  opts: KindOpts = {},
) => lineKind(l, receipt, opts).kind !== "consumable";
