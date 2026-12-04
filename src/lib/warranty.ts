// Hungarian guarantee rules for new consumer goods (as of 2026).
//
// - Mandatory warranty, "kötelező jótállás" (151/2003. (IX. 22.) Korm.
//   rendelet): for new durable goods on the 10/2024. (VI. 28.) IM list, with a
//   gross sale price of at least 10,000 Ft. At least 2 years up to 250,000 Ft,
//   at least 3 years above that. Starts on handover (or installation). The
//   seller must prove the fault is the buyer's, so it is the stronger right.
// - Legal guarantee, "kellékszavatosság" (Ptk. 6:159-6:167): every product,
//   any price, 2 years for consumers. The buyer must prove the fault after the
//   first year. Applies alongside the warranty, so we only show it when no
//   warranty applies.
// - Product guarantee, "termékszavatosság" (Ptk. 6:168-6:170): a claim
//   against the manufacturer, 2 years from when the manufacturer put the
//   product on the market. That date is not on the receipt, so we do not track
//   it; it never runs longer than the legal guarantee from the purchase date.
//
// The IM list is approximated by category (see `mandatoryWarranty` in
// categories.ts): a sneaker or a LEGO set is durable, but not on the list.

import { getCategory } from "./categories";
import { convert, FALLBACK_RATES, type Rates } from "./currency";

export type GuaranteeType = "warranty" | "legal";

export const guaranteeTypes: Record<
  GuaranteeType,
  { name: string; hu: string; description: string }
> = {
  warranty: {
    name: "Mandatory warranty",
    hu: "kötelező jótállás",
    description:
      "Durable goods from 10,000 Ft: 2 years, or 3 years above 250,000 Ft. The seller must repair or replace unless they prove you caused the fault.",
  },
  legal: {
    name: "Legal guarantee",
    hu: "kellékszavatosság",
    description:
      "Every product, 2 years. After the first year you have to show the fault was there at purchase.",
  },
};

export const WARRANTY_MIN_HUF = 10_000;
export const WARRANTY_3Y_ABOVE_HUF = 250_000;

export type Guarantee = {
  type: GuaranteeType;
  years: number;
  ends: string; // YYYY-MM-DD
};

function addYears(isoDate: string, years: number) {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

// Which guarantee a receipt line gets, from its category and the gross price
// of one piece (the law looks at the product's sale price, not the line).
export function guaranteeFor(
  line: { category: string; unitPrice: number; lineTotal: number; quantity: number },
  date: string,
  currency: string,
  rates: Rates = FALLBACK_RATES,
): Guarantee | null {
  const c = getCategory(line.category);
  if (!c?.durable) return null;
  const unit = line.unitPrice || line.lineTotal / (line.quantity || 1);
  const priceHuf = convert(unit, currency || "HUF", "HUF", rates);
  if (unit <= 0) return null; // discount or deposit lines
  const warranty = c.mandatoryWarranty && priceHuf >= WARRANTY_MIN_HUF;
  const type: GuaranteeType = warranty ? "warranty" : "legal";
  const years = warranty && priceHuf > WARRANTY_3Y_ABOVE_HUF ? 3 : 2;
  const ends = addYears(date, years);
  return ends ? { type, years, ends } : null;
}

export const guaranteeLabel = (g: { guaranteeType?: GuaranteeType | null }) =>
  g.guaranteeType ? guaranteeTypes[g.guaranteeType].name : "Guarantee";
