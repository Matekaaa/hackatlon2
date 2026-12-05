// The Árfigyelő match stored on a receipt line (PRD F3). F4 uses
// `candidates` for the 3-way picker; F5 uses the prices.

export type MatchCandidate = {
  ean: string;
  name: string;
  chain: string; // the chain this price is from (the receipt's chain if it sells it)
  packSize?: string;
  minPrice: number | null;
  minUnitPrice: number | null;
  unit: string | null; // what the unit price is per, as Árfigyelő gives it
  categoryId: string | null;
  chains: string[]; // every chain that lists this EAN
};

export type LineMatch = {
  ean: string | null; // null: no product fits
  name?: string;
  chain?: string;
  packSize?: string;
  confidence: number; // 0..1
  reason?: string;
  confirmed?: boolean; // the user confirmed this match (F4); counts as trusted
  method: "ai" | "fuzzy"; // "fuzzy": no AI available, best search hit only
  storeTracked: boolean; // the receipt's store is an Árfigyelő chain
  candidates: MatchCandidate[]; // top 3, best first
};

// Set on the receipt once its lines were matched.
export type MatchInfo = {
  dataDate: string | null; // date of the Árfigyelő file used
  matchedAt: string;
  method: "ai" | "fuzzy";
  ms: number;
};

// Below this, a match shows as "unsure" (and F4 will ask the user).
export const MATCH_THRESHOLD = 0.7;
