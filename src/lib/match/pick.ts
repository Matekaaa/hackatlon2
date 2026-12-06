// F4: the user confirms or fixes an unsure Árfigyelő match in one tap.
// Pure: the scan review (draft) and saved receipts (store) both use it.

import { MATCH_THRESHOLD, type LineMatch } from "./types.ts";
import { categoryOf } from "../savings/equivalents.ts";
import { normalize } from "./normalize.ts";

type LineText = { rawName: string; quantity: number };

// A loose product sold by the kilo, as Árfigyelő names it ("... Ft/kg", "lédig").
const looseName = /ft\s*\/\s*kg|l[eé]dig/i;
// A receipt line sold by weight: a fractional quantity or a "kg" in the text.
const weighedLine = (l: LineText) => !Number.isInteger(l.quantity) || /\bkg\b/i.test(l.rawName);

// An obvious match that is unsure only because it is sold by the kilo: a
// weighed line matched to a loose "Ft/kg" product. Gemini is told to give
// these 0.5-0.65 (only the kind can be checked), and the user's tap could not
// add anything, so they are not asked. Savings treat them as before.
export const looseMatch = (m: LineMatch | null | undefined, line?: LineText) =>
  !!m?.ean && !!line && !!m.name && looseName.test(m.name) && weighedLine(line);

// Does this line need the user? Under the threshold (an AI "none" counts, it
// has confidence 0), not yet answered, with candidates to pick from, and not
// an obvious by-the-kilo match.
export const needsPick = (m: LineMatch | null | undefined, line?: LineText): m is LineMatch =>
  !!m &&
  !m.confirmed &&
  m.confidence < MATCH_THRESHOLD &&
  m.candidates.length > 0 &&
  !looseMatch(m, line);

// Key of a line's printed text: "COORS SÖR 0,5L" and "Coors sör 0,5l" are
// the same line. Matching, asking and answers all go by it.
export const sameLine = (rawName: string) => normalize(rawName);

// Lines that repeat an earlier line of the same receipt (same printed text):
// only the first one asks, and one answer applies to all of them.
export function repeatOfEarlier(lines: { rawName: string }[]): boolean[] {
  const seen = new Set<string>();
  return lines.map((l) => {
    const k = sameLine(l.rawName);
    const dup = seen.has(k);
    seen.add(k);
    return dup;
  });
}

// The match after the user tapped a candidate (`ean`) or "None of these" (null).
// The candidates stay, so the choice can be changed later.
export function pickMatch(m: LineMatch, ean: string | null): LineMatch {
  const c = ean ? m.candidates.find((x) => x.ean === ean) : undefined;
  if (ean && !c) return m;
  // The category for equivalents (F5b): the chosen product's; with "None of
  // these", the one the candidates agree on (never an earlier choice's).
  const cat = c?.categoryId
    ? { id: c.categoryId, name: c.categoryName ?? null, confidence: 0.9 }
    : categoryOf(undefined, m.candidates);
  return {
    ...m,
    ean: c?.ean ?? null,
    name: c?.name,
    chain: c?.chain,
    packSize: c?.packSize,
    confidence: c ? 1 : 0,
    confirmed: true,
    reason: c ? "confirmed by the user" : "the user said none of these match",
    categoryId: cat?.id ?? null,
    categoryName: cat?.name ?? null,
    categoryConfidence: cat?.confidence ?? 0,
  };
}

// A short signature of the lines' matches, so a changed choice makes the
// savings report stale.
export const matchSig = (lines: { match?: LineMatch | null }[]) =>
  lines.map((l) => `${l.match?.ean ?? "-"}${l.match?.confirmed ? "!" : ""}`).join(",");
