// The savings maths (PRD F5). Pure functions: the table lookups come in
// through `Prices`, so everything here runs in unit tests without a database.
// No imports with "@/": the eval script runs this file with Node.
//
// One answer per receipt: for every other chain, price the lines it lists at
// its "from" prices, subtract from what was paid on those lines, and report
// the chain with the biggest basket saving. Never line by line.

import { chainName } from "../chains.ts";
import { MATCH_THRESHOLD, type LineMatch } from "../match/types.ts";
import type {
  BasketOption,
  PriceCheck,
  PriceRow,
  SavingsReport,
  Yearly,
} from "./types.ts";

export const THIN_CHAINS = ["Aldi", "Lidl", "Penny"];

export type Prices = {
  // Every chain's row for one EAN.
  rows(ean: string): PriceRow[];
  isTracked(chain: string): boolean;
};

type Line = {
  rawName: string;
  quantity: number;
  lineTotal: number;
  match?: LineMatch | null;
};
export type ReceiptIn = {
  store: string;
  date: string;
  currency: string;
  lines: Line[];
  match?: { dataDate: string | null } | null;
};

export const trusted = (m: LineMatch | null | undefined): boolean =>
  !!m && !!m.ean && (m.confirmed === true || m.confidence >= MATCH_THRESHOLD);

const round = (n: number) => Math.round(n);
const days = (a: string, b: string) => (Date.parse(a) - Date.parse(b)) / 86_400_000;

// A weighed line ("0,734 KG x 1290") is compared by unit price.
export const isWeighed = (l: Pick<Line, "quantity" | "rawName">) =>
  !Number.isInteger(l.quantity) || /\bkg\s*x\b|\bx\s*\d+\s*\/\s*kg\b/i.test(l.rawName);

// What each line really cost: discount lines are netted off the product line
// printed directly above. A discount with no product line above stays
// receipt-level; one under a non-grocery line is dropped.
export function netPaid(lines: Line[]): { paid: number[]; receiptDiscount: number } {
  const paid = lines.map((l) => l.lineTotal);
  let receiptDiscount = 0;
  lines.forEach((l, i) => {
    if (l.lineTotal >= 0) return;
    let j = i - 1;
    while (j >= 0 && lines[j].lineTotal < 0) j--;
    if (j < 0) receiptDiscount += l.lineTotal;
    else if (lines[j].match) paid[j] += l.lineTotal;
    paid[i] = 0;
  });
  return { paid, receiptDiscount };
}

export function buildReport(
  receipt: ReceiptIn,
  prices: Prices,
  opts: { chains?: string[] | null; dataDate?: string | null } = {},
): SavingsReport {
  const filter = opts.chains?.length ? new Set(opts.chains.map((c) => c.toLowerCase())) : null;
  const dataDate = opts.dataDate ?? receipt.match?.dataDate ?? null;
  const own = chainName(receipt.store);
  const tracked = prices.isTracked(own);
  const { paid } = netPaid(receipt.lines);
  const base: SavingsReport = {
    dataDate,
    receiptDate: receipt.date,
    staleDays: dataDate && days(dataDate, receipt.date) > 60 ? Math.round(days(dataDate, receipt.date)) : 0,
    chains: filter ? [...opts.chains!] : null,
    lineCount: receipt.lines.length,
    lines: [],
    state: "noMatches",
    best: null,
    tracked,
    thinChain: THIN_CHAINS.includes(own) ? own : null,
  };
  if (receipt.currency !== "HUF") return { ...base, state: "foreignCurrency" };

  // Per competitor chain: what this receipt's priceable lines cost there.
  const perChain = new Map<string, { paid: number; cost: number; lines: number }>();
  let grocery = 0;
  let unsure = 0;
  let priceable = 0;
  receipt.lines.forEach((l, index) => {
    const m = l.match;
    if (!m) return; // not a grocery or drugstore line
    grocery++;
    base.lines.push({ index, rawName: l.rawName });
    if (!trusted(m)) {
      if (m.ean) unsure++;
      return;
    }
    const quantity = l.quantity > 0 ? l.quantity : 1;
    const byUnit = isWeighed(l);
    const rows = prices.rows(m.ean!).filter((r) => priceOf(r, byUnit) != null);
    if (rows.length === 0) return;
    priceable++;
    // Cheapest price per chain for this product.
    const cheapest = new Map<string, number>();
    for (const r of rows) {
      const p = priceOf(r, byUnit)!;
      if (p < (cheapest.get(r.chain) ?? Infinity)) cheapest.set(r.chain, p);
    }
    for (const [chain, price] of cheapest) {
      if (chain.toLowerCase() === own.toLowerCase()) continue;
      if (filter && !filter.has(chain.toLowerCase())) continue;
      const t = perChain.get(chain) ?? { paid: 0, cost: 0, lines: 0 };
      t.paid += paid[index];
      t.cost += price * quantity;
      t.lines++;
      perChain.set(chain, t);
    }
  });

  let best: BasketOption | null = null;
  for (const [chain, t] of perChain) {
    const saving = round(t.paid - t.cost);
    // Biggest saving wins; more lines covered breaks a tie.
    if (!best || saving > best.saving || (saving === best.saving && t.lines > best.lines)) {
      best = { chain, paid: round(t.paid), cost: round(t.cost), saving, percent: t.paid > 0 ? saving / t.paid : 0, lines: t.lines, of: priceable };
    }
  }
  base.best = best;
  base.state =
    grocery === 0
      ? "noMatches"
      : best
        ? best.saving > 0
          ? "ok"
          : "allCheapest"
        : unsure > 0 && priceable === 0
          ? "unsureOnly"
          : "nothing";
  return base;
}

const priceOf = (r: PriceRow, byUnit: boolean) => {
  const p = byUnit ? r.minUnitPrice : r.minPrice;
  return p != null && p > 0 ? p : null;
};

// The PriceCheck stored on the receipt: only when a competitor could price
// part of the basket, so a receipt with nothing checkable is never counted as
// "0 Ft overpaid".
export function priceCheckOf(r: SavingsReport, now = new Date()): PriceCheck | null {
  if (!r.best) return null;
  return {
    overpaid: Math.max(0, r.best.saving),
    checkedAt: now.toISOString(),
    dataDate: r.dataDate,
    chain: r.best.chain,
  };
}

export const YEARLY_MIN_SPAN_DAYS = 28;

// About a year of overpaying. From the user's own checked receipts of the
// last 365 days when there are 2+ spanning at least 28 days; otherwise this
// receipt times 52 ("if you shop like this once a week"). Rounded to 100 Ft.
export function yearly(
  current: { date: string; overpaid: number },
  others: { date: string; overpaid: number }[],
  today: string,
): Yearly {
  const recent = [current, ...others].filter((x) => days(today, x.date) <= 365);
  const dates = recent.map((x) => Date.parse(x.date));
  const span = recent.length ? (Math.max(...dates) - Math.min(...dates)) / 86_400_000 : 0;
  const r100 = (n: number) => Math.round(n / 100) * 100;
  if (recent.length >= 2 && span >= YEARLY_MIN_SPAN_DAYS) {
    const sum = recent.reduce((s, x) => s + x.overpaid, 0);
    return { amount: r100((sum / span) * 365), basis: "own", receipts: recent.length };
  }
  return { amount: r100(current.overpaid * 52), basis: "weekly", receipts: 1 };
}
