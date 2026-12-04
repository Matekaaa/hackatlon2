// Edits to a scanned receipt before the user adds it. Pure functions: each
// returns a new receipt, with the sum check and guarantee dates recomputed.

import type { ParsedReceipt, ReceiptLine } from "./receipt";
import { guaranteeFor } from "./warranty";

function withGuarantee(l: ReceiptLine, r: ParsedReceipt): ReceiptLine {
  const g = guaranteeFor(l, r.date, r.currency);
  return {
    ...l,
    guaranteeEnds: g?.ends ?? null,
    guaranteeType: g?.type ?? null,
    guaranteeYears: g?.years ?? null,
  };
}

function finish(r: ParsedReceipt, lines: ReceiptLine[]): ParsedReceipt {
  const linesSum = lines.reduce((s, l) => s + l.lineTotal, 0);
  return {
    ...r,
    lines,
    linesSum,
    sumMatches: Math.abs(linesSum - r.total) <= Math.abs(r.total) * 0.01,
  };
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

export function removeDraftLine(r: ParsedReceipt, index: number) {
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

export function addDraftLine(
  r: ParsedReceipt,
  item: { name: string; price: number; quantity: number; category: string },
) {
  const line: ReceiptLine = withGuarantee(
    {
      rawName: item.name,
      productName: item.name,
      productNameHu: item.name,
      quantity: item.quantity,
      unitPrice: item.price,
      lineTotal: Math.round(item.price * item.quantity * 100) / 100,
      category: item.category,
      guaranteeEnds: null,
      manual: true,
    },
    r,
  );
  return finish(r, [...r.lines, line]);
}
