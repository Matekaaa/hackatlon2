// F4: the user confirms or fixes an unsure Árfigyelő match in one tap.
// Pure: the scan review (draft) and saved receipts (store) both use it.

import { MATCH_THRESHOLD, type LineMatch } from "./types.ts";
import { categoryOf } from "../savings/equivalents.ts";

// Does this line ask the user? Under the threshold (an AI "none" counts, it
// has confidence 0), not yet answered, and with candidates to pick from.
export const needsPick = (m: LineMatch | null | undefined): m is LineMatch =>
  !!m && !m.confirmed && m.confidence < MATCH_THRESHOLD && m.candidates.length > 0;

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
