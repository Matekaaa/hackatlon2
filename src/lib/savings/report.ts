// The savings maths (PRD F5). Pure functions: the table lookups come in
// through `Prices`, so everything here runs in unit tests without a database.
// No imports with "@/": the eval script runs this file with Node.

import { chainName } from "../chains.ts";
import { MATCH_THRESHOLD, type LineMatch } from "../match/types.ts";
import { parsePack } from "../match/normalize.ts";
import type {
  LineSaving,
  PriceCheck,
  PriceRow,
  SavingsReport,
  SwapOption,
  Yearly,
} from "./types.ts";

// Swaps: at least 10% cheaper per unit, pack between half and double.
export const SWAP_MIN_DISCOUNT = 0.1;
export const SWAP_PACK_MIN = 0.5;
export const SWAP_PACK_MAX = 2;
export const SWAPS_PER_LINE = 3;
export const THIN_CHAINS = ["Aldi", "Lidl", "Penny"];

export type Prices = {
  // Every chain's row for one EAN.
  rows(ean: string): PriceRow[];
  // Rows of other products in a category with a unit price at most `maxUnitPrice`.
  swaps(categoryId: string, excludeEan: string, unit: string, maxUnitPrice: number): PriceRow[];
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

export const trusted = (m: LineMatch | null | undefined): m is LineMatch =>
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

// Pack size of the bought product in the base unit (kg, l or db).
function boughtPack(m: LineMatch, rows: PriceRow[]): number | null {
  const fromRows = rows.find((r) => r.packQty)?.packQty ?? null;
  if (fromRows) return fromRows;
  const p = m.packSize ? parsePack(m.packSize) : null;
  return p ? (p.unit === "db" ? p.qty : p.qty / 1000) : null;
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
  const { paid, receiptDiscount } = netPaid(receipt.lines);
  const base: SavingsReport = {
    dataDate,
    receiptDate: receipt.date,
    staleDays: dataDate && days(dataDate, receipt.date) > 60 ? Math.round(days(dataDate, receipt.date)) : 0,
    chains: filter ? [...opts.chains!] : null,
    lineCount: receipt.lines.length,
    state: "noMatches",
    overpaid: 0,
    percent: 0,
    comparedPaid: 0,
    swapSaving: 0,
    cheaperAt: [],
    grocery: 0,
    compared: 0,
    single: 0,
    unsure: 0,
    notListed: 0,
    receiptDiscount,
    tracked,
    thinChain: THIN_CHAINS.includes(own) ? own : null,
    lines: [],
  };
  if (receipt.currency !== "HUF") return { ...base, state: "foreignCurrency" };

  const cheaperAt = new Set<string>();
  receipt.lines.forEach((l, index) => {
    const m = l.match;
    if (!m) return; // not a grocery or drugstore line
    base.grocery++;
    const quantity = l.quantity > 0 ? l.quantity : 1;
    const weighed = isWeighed(l);
    const line: LineSaving = {
      index,
      rawName: l.rawName,
      status: "compared",
      paid: paid[index],
      quantity,
      weighed,
      ownChain: tracked ? own : null,
      saving: 0,
      cheapestAlready: false,
      goodPrice: false,
      swaps: [],
    };
    base.lines.push(line);

    if (!m.ean) {
      line.status = "notListed";
      base.notListed++;
      return;
    }
    if (!trusted(m)) {
      line.status = "unsure";
      base.unsure++;
      return;
    }
    const all = prices.rows(m.ean).filter((r) => priceOf(r, weighed) != null);
    const rows = filter ? all.filter((r) => filter.has(r.chain.toLowerCase())) : all;
    // The own chain's row counts even when a chain filter hides it: the user
    // did shop there. It is only the comparison target that is filtered.
    const chains = new Set(all.map((r) => r.chain));
    if (all.length === 0) {
      line.status = "noPrice";
      return;
    }
    if (chains.size < 2) {
      line.status = "single";
      line.onlyAt = [...chains][0];
      base.single++;
    } else {
      base.compared++;
      base.comparedPaid += paid[index];
    }
    const pool = rows.length ? rows : all;
    const best = pool.reduce((a, b) => (priceOf(a, weighed)! <= priceOf(b, weighed)! ? a : b));
    const cheapest = priceOf(best, weighed)!;
    if (line.status === "compared") {
      line.cheapest = { chain: best.chain, price: cheapest, byUnit: weighed };
      line.saving = Math.max(0, round(paid[index] - cheapest * quantity));
      if (line.saving === 0) {
        if (own && best.chain.toLowerCase() === own.toLowerCase()) line.cheapestAlready = true;
        else if (paid[index] < cheapest * quantity) line.goodPrice = true;
        else line.cheapestAlready = true;
      } else {
        base.overpaid += line.saving;
        cheaperAt.add(best.chain);
      }
    }
    line.swaps = swapsFor(m, line, all, prices, filter);
  });

  // Best swap, only on lines with no same-product saving (never both).
  base.swapSaving = base.lines.reduce(
    (s, l) => s + (l.saving === 0 && l.status !== "unsure" ? (l.swaps[0]?.saving ?? 0) : 0),
    0,
  );
  base.cheaperAt = [...cheaperAt];
  base.percent = base.comparedPaid > 0 ? base.overpaid / base.comparedPaid : 0;
  base.state =
    base.grocery === 0
      ? "noMatches"
      : base.compared > 0
        ? base.overpaid > 0
          ? "ok"
          : "allCheapest"
        : base.unsure > 0 && base.unsure === base.grocery - base.notListed
          ? "unsureOnly"
          : "nothing";
  return base;
}

const priceOf = (r: PriceRow, byUnit: boolean) => {
  const p = byUnit ? r.minUnitPrice : r.minPrice;
  return p != null && p > 0 ? p : null;
};

function swapsFor(
  m: LineMatch,
  line: LineSaving,
  rows: PriceRow[],
  prices: Prices,
  filter: Set<string> | null,
): SwapOption[] {
  const first = rows[0];
  const categoryId = first?.categoryId ?? m.candidates.find((c) => c.ean === m.ean)?.categoryId ?? null;
  const unit = first?.unit ?? null;
  if (!categoryId || !unit || line.paid <= 0) return [];
  const pack = boughtPack(m, rows);
  // Quantity bought in the base unit, and what was paid per base unit.
  const qtyBase = line.weighed ? line.quantity : pack ? pack * line.quantity : null;
  if (!qtyBase) return [];
  const paidPerUnit = line.paid / qtyBase;
  const best = new Map<string, SwapOption>();
  for (const r of prices.swaps(categoryId, m.ean!, unit, paidPerUnit * (1 - SWAP_MIN_DISCOUNT))) {
    if (r.ean === m.ean || r.unit !== unit || !r.minUnitPrice || r.minUnitPrice <= 0) continue;
    if (filter && !filter.has(r.chain.toLowerCase())) continue;
    if (r.minUnitPrice > paidPerUnit * (1 - SWAP_MIN_DISCOUNT)) continue;
    if (!line.weighed && pack && r.packQty) {
      const ratio = r.packQty / pack;
      if (ratio < SWAP_PACK_MIN || ratio > SWAP_PACK_MAX) continue;
    }
    const saving = round((paidPerUnit - r.minUnitPrice) * qtyBase);
    if (saving <= 0) continue;
    const prev = best.get(r.ean);
    if (!prev || prev.unitPrice > r.minUnitPrice)
      best.set(r.ean, { ean: r.ean, name: r.name, chain: r.chain, unitPrice: r.minUnitPrice, unit, saving });
  }
  return [...best.values()].sort((a, b) => b.saving - a.saving).slice(0, SWAPS_PER_LINE);
}

// The PriceCheck stored on the receipt: only when something was compared, so
// a receipt with nothing checkable is never counted as "0 Ft overpaid".
export function priceCheckOf(r: SavingsReport, now = new Date()): PriceCheck | null {
  if (r.compared === 0) return null;
  return {
    overpaid: r.overpaid,
    checkedAt: now.toISOString(),
    dataDate: r.dataDate,
    compared: r.compared,
    swapSaving: r.swapSaving,
  };
}

export function bigNumber(r: SavingsReport, includeSwaps: boolean) {
  return r.overpaid + (includeSwaps ? r.swapSaving : 0);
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
