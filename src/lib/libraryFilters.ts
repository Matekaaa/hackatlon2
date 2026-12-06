// The library's filters, kept in the URL as repeated ?f= values
// (/library?f=valuable&f=starred). Old single-value links still work.
//
// How several filters combine (so a selection never comes back empty by
// accident, and never becomes a useless "everything"):
// - SCOPE filters add sections, joined with OR: Consumables, Valuables,
//   Receipts and any category ("Consumables or Fashion"). None selected means
//   everything.
// - NARROWING filters cut down whatever is shown, joined with AND with the
//   scope and with each other: Starred, Warranty expiring soon, Price watched, Recalled, Used,
//   Returnable (an online order still inside its 14-day return period).
//   "Fashion + Starred" is the starred fashion items.
// Add new filters of either kind below; categories stay last in the menu.

import { categoriesIn, getCategory, groups } from "./categories";

export const CAT = "cat:"; // ?f=cat:groceries
export const MAX_FILTERS = 20; // more than this in the URL is ignored

export const SCOPE_TOKENS = ["consumable", "valuable", "service", "receipts"] as const;
export const NARROW_TOKENS = ["starred", "expiring", "watched", "recalled", "used", "returnable"] as const;

// Every valid token in display order, used to keep the URL canonical.
const ORDER: string[] = [
  ...SCOPE_TOKENS,
  ...NARROW_TOKENS,
  ...groups.flatMap((g) => categoriesIn(g.id).map((c) => CAT + c.slug)),
];

export const isValid = (token: string) =>
  ORDER.includes(token) || (token.startsWith(CAT) && getCategory(token.slice(CAT.length)) != null);

// URL values → the valid, distinct tokens (at most MAX_FILTERS), canonical order.
export function parseFilters(values: string[]): string[] {
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.size >= MAX_FILTERS) break;
    if (isValid(v)) seen.add(v);
  }
  return sortTokens([...seen]);
}

const rank = (t: string) => {
  const i = ORDER.indexOf(t);
  return i === -1 ? ORDER.length : i;
};
export const sortTokens = (tokens: string[]) => [...tokens].sort((a, b) => rank(a) - rank(b));

// Reclicking a selected filter removes it.
export const toggleToken = (tokens: string[], token: string) =>
  tokens.includes(token) ? tokens.filter((t) => t !== token) : sortTokens([...tokens, token]);

export function splitFilters(tokens: string[]) {
  return {
    groups: new Set(tokens.filter((t) => t === "consumable" || t === "valuable" || t === "service")),
    cats: new Set(tokens.filter((t) => t.startsWith(CAT)).map((t) => t.slice(CAT.length))),
    receipts: tokens.includes("receipts"),
    starred: tokens.includes("starred"),
    expiring: tokens.includes("expiring"),
    watched: tokens.includes("watched"),
    recalled: tokens.includes("recalled"),
    used: tokens.includes("used"),
    returnable: tokens.includes("returnable"),
  };
}
