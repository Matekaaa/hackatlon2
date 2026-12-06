// Edits to a receipt (during review, or deleting a saved item). Pure functions: each
// returns a new receipt, with the sum check and guarantee dates recomputed.

import { sumsMatch, type ParsedReceipt, type ReceiptLine } from "./receipt.ts";
import type { Kind } from "./classify.ts";
import { guaranteeFor } from "./warranty.ts";
import { groupOfKind, placeCategory } from "./categories.ts";
import { pickMatch, sameLine } from "./match/pick.ts";

function withGuarantee(l: ReceiptLine, r: ParsedReceipt): ReceiptLine {
  const g = guaranteeFor(l, r.date, r.currency, undefined, r.deliveredOn);
  return {
    ...l,
    guaranteeEnds: g?.ends ?? null,
    guaranteeType: g?.type ?? null,
    guaranteeYears: g?.years ?? null,
  };
}

function finish<R extends ParsedReceipt>(r: R, lines: ReceiptLine[]): R {
  const linesSum = lines.reduce((s, l) => s + l.lineTotal, 0);
  return {
    ...r,
    lines,
    linesSum,
    sumMatches: sumsMatch(linesSum, r.total, r.currency),
  };
}

// The user typed the purchase date of a receipt with none on the photo:
// every guarantee counts from it.
export function setDraftDate<R extends ParsedReceipt>(r: R, date: string): R {
  const next = { ...r, date, dateMissing: undefined };
  return { ...next, lines: next.lines.map((l) => withGuarantee(l, next)) };
}

// A line under a paid warranty keeps its category (the warranty is tied to it).
export function setDraftCategory(r: ParsedReceipt, index: number, slug: string) {
  return finish(
    r,
    r.lines.map((l, i) =>
      i !== index || l.extraWarranty?.source === "receipt"
        ? l
        : withGuarantee({ ...l, category: slug, edited: true }, r),
    ),
  );
}

// F6 one-tap fix: Consumables (used up) or Valuables (twin). The category
// moves along when it is not one of the new group's.
export function setDraftKind(r: ParsedReceipt, index: number, kind: Kind) {
  return finish(
    r,
    r.lines.map((l, i) =>
      i !== index
        ? l
        : withGuarantee(
            {
              ...l,
              kind,
              kindEdited: true,
              category: placeCategory(l.category, groupOfKind(kind)),
            },
            r,
          ),
    ),
  );
}

export function removeDraftLine<R extends ParsedReceipt>(r: R, index: number): R {
  const removed = r.lines[index];
  const lines = r.lines
    .map((l, i): ReceiptLine => {
      // Removing a paid warranty line takes its extra years off the product.
      if (removed.coversLine === i && l.extraWarranty?.source === "receipt") {
        return withGuarantee({ ...l, extraWarranty: null }, r);
      }
      // Removing a product leaves its warranty line unattached.
      if (l.coversLine === index) return { ...l, coversLine: undefined };
      return l;
    })
    .filter((_, i) => i !== index)
    // Line positions after the removed one move up by one.
    .map((l) =>
      l.coversLine != null && l.coversLine > index
        ? { ...l, coversLine: l.coversLine - 1 }
        : l,
    );
  return finish(r, lines);
}

// F4: the user picked the right product (or "None of these") for an unsure
// match. The savings report is dropped so it is worked out again.
// The answer applies to every line with the same printed text.
export function setDraftMatch<R extends ParsedReceipt>(r: R, index: number, ean: string | null): R {
  const key = sameLine(r.lines[index]?.rawName ?? "");
  return {
    ...r,
    lines: r.lines.map((l, i) =>
      (i === index || sameLine(l.rawName) === key) && l.match ? { ...l, match: pickMatch(l.match, ean) } : l,
    ),
    savings: undefined,
    priceCheck: undefined,
  };
}
