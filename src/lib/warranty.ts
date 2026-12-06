// Hungarian guarantee rules for consumer goods (as of 2026). Rules live here,
// in code; Gemini never decides a date, a duration or whether a right applies.
//
// - Mandatory warranty, "kötelező jótállás" (151/2003. (IX. 22.) Korm.
//   rendelet): only for NEW durable goods on the 10/2024. (VI. 28.) IM list
//   (src/lib/imList.ts), with a gross sale price of at least 10,000 Ft. At
//   least 2 years up to 250,000 Ft, at least 3 years above that. Starts on
//   handover, or on installation by the seller (151/2003 4. §). The seller
//   must prove the fault is the buyer's, so it is the stronger right.
//   Never for used goods.
// - Legal guarantee, "kellékszavatosság" (Ptk. 6:159-6:167): every product
//   bought from a business, any price, 2 years for consumers, from
//   performance (delivery). For used goods the seller may shorten it to 1 year
//   (Ptk. 6:163), so we count 1 year and say to check the contract. The buyer
//   must prove the fault after the first year. It runs alongside the
//   warranty: `guaranteeFor` returns both end dates.
// - Product guarantee, "termékszavatosság" (Ptk. 6:168-6:170): a claim
//   against the manufacturer, 2 years from when the manufacturer put the
//   product on the market. That date is not on the receipt, so we do not track
//   it; it never runs longer than the legal guarantee from the purchase date.
//
// - Extended warranty, "önkéntes / kiterjesztett jótállás": extra years the
//   shop sells (a separate receipt line such as "GARANCIA +2 EV") or the
//   manufacturer gives for free (entered by hand). We add the extra years
//   after the statutory period, which is how most Hungarian shops sell it;
//   the contract can differ, so the hover text says where it came from.
//
// Start date: the line's delivery date if known, else the receipt's, else the
// purchase date (online orders arrive days later).
// Which lines get dates at all: durable ones (src/lib/classify.ts). Receipts
// saved before the IM list item was read fall back to the category's
// `mandatoryWarranty` and are labelled "estimated from the category".

import { getCategory } from "./categories.ts";
import { convert, FALLBACK_RATES, type Rates } from "./currency.ts";
import { lineKind, type KindLine, type KindOpts } from "./classify.ts";
import type { Lang } from "./i18n";

export type GuaranteeType = "warranty" | "legal" | "extended";

// Extra years on top of the statutory guarantee, stored on the product line.
export type ExtraWarranty = {
  years: number;
  source: "receipt" | "manual"; // paid line on the receipt, or a free extra typed in
  price?: number; // what the paid warranty line cost
};

export const guaranteeTypes: Record<
  GuaranteeType,
  // name/description: English; huName/huDescription: Hungarian mode;
  // hu: the Hungarian legal term, shown in both languages.
  { name: string; hu: string; description: string; huName: string; huDescription: string }
> = {
  warranty: {
    name: "Mandatory warranty",
    hu: "kötelező jótállás",
    description:
      "Durable goods from 10,000 Ft: 2 years, or 3 years above 250,000 Ft. The seller must repair or replace unless they prove you caused the fault.",
    huName: "Kötelező jótállás",
    huDescription:
      "10 000 Ft feletti tartós cikkek: 2 év, 250 000 Ft felett 3 év. Az eladónak javítania vagy cserélnie kell, hacsak nem bizonyítja, hogy a hibát te okoztad.",
  },
  legal: {
    name: "Legal guarantee",
    hu: "kellékszavatosság",
    description:
      "Every product, 2 years. After the first year you have to show the fault was there at purchase.",
    huName: "Kellékszavatosság",
    huDescription:
      "Minden termékre, 2 év. Az első év után neked kell bizonyítanod, hogy a hiba már a vásárláskor megvolt.",
  },
  extended: {
    name: "Extended warranty",
    hu: "önkéntes / kiterjesztett jótállás",
    description:
      "Extra years bought at the till (a separate line on the receipt) or given by the store or manufacturer, on top of the legal ones. Its terms are in its own contract.",
    huName: "Kiterjesztett jótállás",
    huDescription:
      "A kasszánál vásárolt (külön sor a blokkon) vagy a bolttól, gyártótól kapott extra évek a törvényes időn felül. A feltételei a saját szerződésében vannak.",
  },
};

export const WARRANTY_MIN_HUF = 10_000;
export const WARRANTY_3Y_ABOVE_HUF = 250_000;

// A collectible drink has the legal guarantee like anything else. Only a
// drink the user moved to Valuables by hand skips it, unless the advanced
// setting "Guarantee for collectibles" is on (opts.collectibleGuarantee).
export type GuaranteeOpts = { collectibleGuarantee?: boolean; kind?: KindOpts };

export const USED_LEGAL_YEARS = 1;
export const LEGAL_YEARS = 2;

export type Guarantee = {
  type: GuaranteeType; // the strongest cover, for the badge and the bar
  years: number; // total, extra years included
  ends: string; // YYYY-MM-DD, end of all cover
  baseType: Exclude<GuaranteeType, "extended">;
  extraYears: number;
  // Both statutory rights, each with its own end date.
  legalEnds: string;
  legalYears: number;
  warrantyEnds: string | null; // null: no mandatory warranty
  warrantyYears: number | null;
  start: string; // the date the guarantees count from
  startFrom: "delivery" | "purchase";
  imItem: number; // IM list item, 0 = not on the list
  imEstimated: boolean; // no item read: guessed from the category
  used: boolean;
};

function addYears(isoDate: string, years: number) {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

export type GuaranteeLine = KindLine & {
  extraWarranty?: ExtraWarranty | null;
  imItem?: number | null;
  used?: boolean;
  deliveredOn?: string | null;
  madeValuable?: boolean;
};

// Which guarantees a receipt line gets, from its kind, its IM list item and
// the gross price of one piece (the law looks at the product's sale price,
// not the line). Extra years on top are added at the end (see "Extended
// warranty" above). `deliveredOn` is the receipt's delivery date.
export function guaranteeFor(
  line: GuaranteeLine,
  date: string,
  currency: string,
  rates: Rates = FALLBACK_RATES,
  deliveredOn?: string | null,
  opts: GuaranteeOpts = {},
): Guarantee | null {
  const extraYears = Math.max(0, line.extraWarranty?.years ?? 0);
  const { kind } = lineKind(line, { date, currency }, { ...opts.kind, rates });
  const covered =
    kind === "durable" ||
    (kind === "collectible" && (!line.madeValuable || !!opts.collectibleGuarantee));
  // Other lines only get a date when someone added extra years by hand.
  if (!covered && extraYears === 0) return null;
  const unit = line.unitPrice || line.lineTotal / (line.quantity || 1);
  if (unit <= 0) return null; // discount or deposit lines
  const priceHuf = convert(unit, currency || "HUF", "HUF", rates);
  const used = !!line.used;
  const imEstimated = line.imItem == null;
  const imItem = imEstimated ? 0 : Math.max(0, Math.round(line.imItem!));
  const onList = imEstimated ? !!getCategory(line.category)?.mandatoryWarranty : imItem > 0;
  const warranty = !used && onList && priceHuf >= WARRANTY_MIN_HUF;
  const warrantyYears = warranty ? (priceHuf > WARRANTY_3Y_ABOVE_HUF ? 3 : 2) : null;
  const legalYears = used ? USED_LEGAL_YEARS : LEGAL_YEARS;
  const delivery = line.deliveredOn || deliveredOn || null;
  const start = delivery || date;
  const legalEnds = addYears(start, legalYears);
  if (!legalEnds) return null;
  const warrantyEnds = warrantyYears ? addYears(start, warrantyYears) : null;
  const baseType = warranty ? "warranty" : "legal";
  const baseYears = warrantyYears ?? legalYears;
  const years = baseYears + extraYears;
  const ends = addYears(start, years)!;
  return {
    type: extraYears > 0 ? "extended" : baseType,
    years,
    ends,
    baseType,
    extraYears,
    legalEnds,
    legalYears,
    warrantyEnds,
    warrantyYears,
    start,
    startFrom: delivery ? "delivery" : "purchase",
    imItem,
    imEstimated,
    used,
  };
}

// Is this receipt line itself a paid warranty, and for how many years?
// Matches lines like "GARANCIA +2 EV", "Kiterjesztett jótállás 36 hó",
// "Extended warranty 3 yrs". Returns 0 when it is not one.
export function paidWarrantyYears(text: string): number {
  const t = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (!/garanci|jotall|warrant|guarantee|kiterjesztett|biztositas/.test(t))
    return 0;
  const y = t.match(/(\d+(?:[.,]\d+)?)\s*(?:ev|year|yr|y\b)/);
  if (y) return parseFloat(y[1].replace(",", "."));
  const m = t.match(/(\d+)\s*(?:honap|ho\b|month|mo\b)/);
  return m ? Math.round((parseInt(m[1]) / 12) * 10) / 10 : 0;
}

// Hover text for a guarantee, e.g. "2 yrs kötelező jótállás + 2 yrs paid on the receipt".
export function guaranteeDetail(
  g: {
    guaranteeType?: GuaranteeType | null;
    guaranteeYears?: number | null;
    extraWarranty?: ExtraWarranty | null;
  },
  lang: Lang = "en",
) {
  if (!g.guaranteeType) return "";
  const extra = g.extraWarranty?.years ?? 0;
  if (g.guaranteeType !== "extended" || !extra)
    return `${guaranteeTypes[g.guaranteeType].hu}: ${guaranteeText(g.guaranteeType, lang).description}`;
  const base = (g.guaranteeYears ?? extra) - extra;
  const paid = g.extraWarranty?.source === "receipt";
  if (lang === "hu")
    return `${base} év törvényes (jótállás vagy szavatosság) + ${extra} év extra, ${
      paid ? "fizetős, a blokkon" : "ingyenes, a bolttól vagy a gyártótól"
    }`;
  const from = paid
    ? "paid, on the receipt"
    : "free, from the store or manufacturer";
  return `${base} yrs legal (jótállás or szavatosság) + ${extra} yrs extra, ${from}`;
}

// Name and description of a guarantee type in the chosen language.
export const guaranteeText = (type: GuaranteeType, lang: Lang) =>
  lang === "hu"
    ? { name: guaranteeTypes[type].huName, description: guaranteeTypes[type].huDescription }
    : { name: guaranteeTypes[type].name, description: guaranteeTypes[type].description };

export const guaranteeLabel = (
  g: { guaranteeType?: GuaranteeType | null },
  lang: Lang = "en",
) =>
  g.guaranteeType
    ? guaranteeText(g.guaranteeType, lang).name
    : lang === "hu"
      ? "Garancia"
      : "Guarantee";

// Where a guarantee stands today, for the bar and tag colour, the "!" on list
// rows and the "Warranty expiring soon" filter (one rule for all of them):
// - "soon": under a month left (red)
// - "half": over half of the time gone (amber)
// - "ok": otherwise (green); "expired" once the end date has passed.
export type WarrantyStage = "ok" | "half" | "soon" | "expired";

export function warrantyStage(
  from: string | null | undefined, // purchase date, YYYY-MM-DD
  to: string | null | undefined, // guarantee end, YYYY-MM-DD
  today: string,
): WarrantyStage | null {
  if (!to) return null;
  if (to < today) return "expired";
  // "Under a month left": the end is before the same day next month.
  const [y, m, d] = today.split("-").map(Number);
  const inAMonth = new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  const start = from ? Date.parse(from) : NaN;
  const end = Date.parse(to);
  const share =
    Number.isNaN(start) || end <= start
      ? 0
      : (Date.parse(today) - start) / (end - start);
  if (to < inAMonth) return "soon";
  if (share > 0.5) return "half";
  return "ok";
}
