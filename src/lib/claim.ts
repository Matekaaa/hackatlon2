// The claim assistant's rules: which route fits a problem with a bought item,
// which deadlines apply, and what to do next. Plain code, no AI, so the legal
// part is predictable and tested (tests/unit/claim.test.ts). Gemini only reads
// the user's description and writes the letter (see /api/claim).
//
// Hungarian consumer rules used here (guidance, not legal advice; check the
// sources before relying on a detail):
// - Withdrawal, "elállás" (45/2014. (II. 26.) Korm. rendelet): online and other
//   distance purchases can be returned without a reason within 14 days of
//   receiving the goods. Shops have no such duty; returns there are goodwill.
// - Mandatory warranty, "kötelező jótállás" (151/2003. (IX. 22.) Korm.
//   rendelet): if the buyer asks for a replacement within 3 working days of
//   purchase, the seller must replace a faulty product. If a repair does not
//   happen within 30 days, or the product fails again after three repairs, the
//   buyer can ask for a replacement or refund. The seller must prove a fault
//   was caused by the buyer.
// - Legal guarantee, "kellékszavatosság" (Ptk. 6:159-6:167): 2 years. In the
//   first year the fault is presumed to have existed at purchase; after that
//   the buyer must show it. Repair or replacement first; price cut or
//   withdrawal only if those fail.
// - Every guarantee claim gets a written record, "jegyzőkönyv", from the
//   seller (19/2014. (IV. 29.) NGM rendelet). Ask for your copy.
// - Above 50,000 Ft the seller should hand over a warranty card, "jótállási
//   jegy" (paper or electronic). If it is missing, the receipt still proves
//   the purchase.

import type { GuaranteeType } from "./warranty";

export type Cause = "fault" | "accident" | "theft" | "changed_mind";
export type Channel = "store" | "online";
export type Wish = "repair" | "replace" | "refund" | "unsure";
export type Card = "have" | "missing" | "unsure";

export type ClaimAnswers = {
  description: string; // what happened, in the user's words
  cause: Cause;
  channel: Channel;
  wish: Wish;
  repairs: number; // earlier repairs of the same fault
  card?: Card; // only asked for warranty items from 50,000 Ft
  unused?: boolean; // only asked for online returns
};

// What the app already knows about the item.
export type ClaimItem = {
  name: string; // English product name
  nameHu?: string; // Hungarian product name, for a Hungarian letter
  rawName: string;
  store: string;
  date: string; // purchase, YYYY-MM-DD
  // Delivery (handover) date when known: withdrawal, the 3-working-day swap
  // and the 1-year presumption count from it (online orders arrive later).
  deliveredOn?: string | null;
  used?: boolean; // a used item: no mandatory warranty, legal guarantee may be 1 year
  priceHuf: number; // one piece, in forints
  guaranteeType: GuaranteeType | null; // what the item shows (extended if extra years)
  guaranteeEnds: string | null; // end of all cover, extra years included
  baseType: "warranty" | "legal" | null; // the statutory cover under any extension
  baseEnds: string | null; // end of the statutory cover
};

export type Route =
  | "withdrawal" // online, within 14 days: return without a reason
  | "swap" // mandatory warranty, within 3 working days: replacement
  | "warranty" // mandatory warranty: repair or replacement
  | "legal" // legal guarantee: repair or replacement
  | "extended" // in the extra years: the extended warranty's own terms
  | "insurance" // accident or theft: not a guarantee case
  | "store_policy" // changed mind, bought in a shop: goodwill only
  | "expired"; // no guarantee left

export type Deadline = {
  kind: "withdrawal" | "swap" | "presumption" | "statutory" | "guarantee";
  date: string;
};

export type Assessment = {
  route: Route;
  daysSince: number;
  deadlines: Deadline[]; // still open ones only, soonest first
  sellerMustProve: boolean; // the seller must prove the fault is the buyer's
  strongerRemedy: boolean; // replacement or refund can be asked straight away
  needsCard: boolean; // ask about the warranty card
  steps: string[]; // keys of next steps, in order
  documents: string[]; // keys of what to bring
};

export const WITHDRAWAL_DAYS = 14;
export const SWAP_WORKING_DAYS = 3;
export const CARD_FROM_HUF = 50_000;
export const REPAIRS_BEFORE_REFUND = 3;

const DAY = 86_400_000;
const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  Math.round((utc(to) - utc(from)) / DAY);

export const addDays = (date: string, n: number) => iso(utc(date) + n * DAY);

// Same day `n` years later (29 Feb becomes 1 Mar in other years).
export const addYears = (date: string, n: number) => {
  const d = new Date(utc(date));
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return iso(d.getTime());
};

// The date `n` working days after `date` (weekends skipped; public holidays
// are not, so the real deadline can be a day or two later, never earlier).
export function addWorkingDays(date: string, n: number) {
  let t = utc(date);
  let left = n;
  while (left > 0) {
    t += DAY;
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return iso(t);
}

// Does this item get the warranty-card question? Mandatory warranty (or an
// extension on top of it) from 50,000 Ft.
export const asksForCard = (item: ClaimItem) =>
  item.priceHuf >= CARD_FROM_HUF && item.baseType === "warranty";

export function assessClaim(item: ClaimItem, a: ClaimAnswers, today: string): Assessment {
  const daysSince = daysBetween(item.date, today);
  const open = (d: Deadline) => d.date >= today;
  const deadlines: Deadline[] = [];
  const steps: string[] = [];
  const documents: string[] = ["receipt"];
  const active = !!item.guaranteeEnds && item.guaranteeEnds >= today;
  // An extended warranty sits on top of a statutory one: the statutory rules
  // apply until baseEnds, the extension's own terms after that.
  const inBase = !!item.baseEnds && item.baseEnds >= today;
  const mandatory = item.baseType === "warranty";

  const from = item.deliveredOn || item.date;
  const withdrawalEnds = addDays(from, WITHDRAWAL_DAYS);
  const swapEnds = addWorkingDays(from, SWAP_WORKING_DAYS);
  const presumptionEnds = addDays(from, 365);

  let route: Route;
  if (a.cause === "accident" || a.cause === "theft") {
    route = "insurance";
  } else if (a.cause === "changed_mind") {
    route = a.channel === "online" && today <= withdrawalEnds ? "withdrawal" : "store_policy";
  } else if (!active) {
    route = "expired";
  } else if (mandatory && inBase && today <= swapEnds) {
    route = "swap";
  } else if (!inBase) {
    route = "extended";
  } else {
    route = mandatory ? "warranty" : "legal";
  }

  // Deadlines worth showing, whatever the route.
  if (a.channel === "online") deadlines.push({ kind: "withdrawal", date: withdrawalEnds });
  if (mandatory && inBase) deadlines.push({ kind: "swap", date: swapEnds });
  if (!mandatory && inBase && route !== "insurance") deadlines.push({ kind: "presumption", date: presumptionEnds });
  // With extra years, the statutory cover ends first and the extension takes over.
  if (item.baseEnds && item.guaranteeEnds && item.baseEnds < item.guaranteeEnds)
    deadlines.push({ kind: "statutory", date: item.baseEnds });
  if (item.guaranteeEnds) deadlines.push({ kind: "guarantee", date: item.guaranteeEnds });
  const openDeadlines = deadlines.filter(open).sort((x, y) => x.date.localeCompare(y.date));

  const sellerMustProve =
    (route === "warranty" || route === "swap") ||
    (route === "legal" && today <= presumptionEnds);
  const strongerRemedy =
    route === "swap" || ((route === "warranty" || route === "extended") && a.repairs >= REPAIRS_BEFORE_REFUND);
  const needsCard = asksForCard(item) && (route === "warranty" || route === "swap" || route === "extended");

  switch (route) {
    case "withdrawal":
      steps.push("withdrawal_notify", "withdrawal_send_back", "withdrawal_refund");
      documents.push("order");
      if (a.unused === false) steps.push("withdrawal_used");
      break;
    case "store_policy":
      steps.push("store_ask_policy", "store_bring_unused");
      documents.push("packaging");
      break;
    case "swap":
      steps.push("swap_go_now", "claim_record", "swap_refuse_repair");
      documents.push("item");
      break;
    case "warranty":
    case "legal":
    case "extended":
      if (route === "extended") steps.push("extended_terms");
      steps.push("claim_go", "claim_record");
      if (strongerRemedy) steps.push("claim_repairs_refund");
      else steps.push("claim_repair_first", route === "legal" ? "claim_reasonable" : "claim_30_days");
      if (route === "legal" && !sellerMustProve) steps.push("legal_show_fault");
      documents.push("item", "photos");
      break;
    case "insurance":
      if (a.cause === "theft") steps.push("theft_police");
      steps.push("insurance_check", "insurance_claim", "insurance_not_guarantee");
      documents.push("photos", "value");
      break;
    case "expired":
      steps.push("expired_ask_goodwill", "expired_manufacturer", "expired_repair_shop");
      break;
  }
  if (needsCard) documents.push(a.card === "have" ? "card" : "card_missing");

  return {
    route,
    daysSince,
    deadlines: openDeadlines,
    sellerMustProve,
    strongerRemedy,
    needsCard,
    steps,
    documents,
  };
}

// F11: the 14-day withdrawal countdown of an online order, shown on the item
// and its digital twin. An order counts as online when it has a delivery date
// (as for price drops); the 14 days run from that handover. null when the
// item is not an online order, or the window ended over a week ago.
export type ReturnLevel = "ok" | "soon" | "urgent" | "expired";
export const RETURN_SOON_DAYS = 7; // yellow from here
export const RETURN_URGENT_DAYS = 3; // red from here
export const RETURN_EXPIRED_SHOWN_DAYS = 7; // "expired" stays this long

export function returnWindow(deliveredOn: string | null | undefined, today: string) {
  if (!deliveredOn || !/^\d{4}-\d{2}-\d{2}$/.test(deliveredOn)) return null;
  const ends = addDays(deliveredOn, WITHDRAWAL_DAYS);
  const daysLeft = daysBetween(today, ends); // 0: today is the last day
  if (daysLeft < -RETURN_EXPIRED_SHOWN_DAYS) return null;
  const level: ReturnLevel =
    daysLeft < 0 ? "expired" : daysLeft <= RETURN_URGENT_DAYS ? "urgent" : daysLeft <= RETURN_SOON_DAYS ? "soon" : "ok";
  return { ends, daysLeft, level };
}

// Árukereső's own search page for the product name: only a link, nothing is
// fetched from it.
export const arukeresoUrl = (name: string) =>
  `https://www.arukereso.hu/CategorySearch.php?st=${encodeURIComponent(name.trim()).replace(/%20/g, "+")}`;
