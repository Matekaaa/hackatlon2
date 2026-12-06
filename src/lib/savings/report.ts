// The savings maths (PRD F5). Pure functions: the table lookups come in
// through `Prices`, so everything here runs in unit tests without a database.
// No imports with "@/": the eval script runs this file with Node.
//
// One answer per receipt: for every other chain, price the lines it lists at
// its "from" prices, subtract from what was paid on those lines, and report
// the chain with the biggest basket saving. Never line by line.

import { chainName } from "../chains.ts";
import { lineKind, type KindLine } from "../classify.ts";
import { MATCH_THRESHOLD, type LineMatch } from "../match/types.ts";
import { boughtQty, brandLock, CATEGORY_FLOOR, isBio, pricedByChain } from "./equivalents.ts";
import type {
  BasketOption,
  OneOff,
  PriceCheck,
  PriceRow,
  PricedItem,
  SavingsReport,
  WebPrice,
  Yearly,
} from "./types.ts";

export const THIN_CHAINS = ["Aldi", "Lidl", "Penny"];

export type Prices = {
  // Every chain's row for one EAN.
  rows(ean: string): PriceRow[];
  // Every chain's rows of one category (for equivalents).
  categoryRows(categoryId: string): PriceRow[];
  isTracked(chain: string): boolean;
};

type Line = {
  rawName: string;
  category?: string;
  unitPrice?: number;
  kind?: KindLine["kind"];
  productNameHu?: string;
  productName?: string;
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
  opts: { chains?: string[] | null; dataDate?: string | null; web?: WebPrice[]; equivalents?: boolean } = {},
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
  type Tot = { paid: number; cost: number; lines: number; same: number; eq: number; web: number; items: PricedItem[] };
  const perChain = new Map<string, Tot>();
  const allow = (chain: string) =>
    chain.toLowerCase() !== own.toLowerCase() && (!filter || filter.has(chain.toLowerCase()));
  const webBy = new Map<number, WebPrice[]>();
  for (const w of opts.web ?? []) {
    // Line indexes shift when a line is removed: a price only counts on the
    // line it was found for.
    if (receipt.lines[w.index]?.rawName !== w.rawName) continue;
    webBy.set(w.index, [...(webBy.get(w.index) ?? []), w]);
  }
  const catCache = new Map<string, PriceRow[]>();
  let grocery = 0;
  let unsure = 0;
  let identified = 0; // lines with a known price somewhere, own chain included
  receipt.lines.forEach((l, index) => {
    const m = l.match;
    // Exact web offers (same model, built into a sample) price lines that are
    // not groceries too, such as a TV.
    const exact = (webBy.get(index) ?? []).filter((w) => w.exact);
    if (!m && exact.length === 0) return; // not a grocery or drugstore line
    grocery++;
    base.lines.push({ index, rawName: l.rawName });
    const sure = !!m && trusted(m);
    const catOk = !!m?.categoryId && (m.categoryConfidence ?? 0) >= CATEGORY_FLOOR;
    const quantity = l.quantity > 0 ? l.quantity : 1;
    const byUnit = isWeighed(l);
    // What each chain would charge for this line, cheapest first pick.
    const priced = new Map<string, { kind: PricedItem["kind"]; cost: number; name: string; url?: string; fetchedAt?: string; exact?: boolean }>();
    let counted = false; // a known price somewhere for this line
    if (m && (sure || catOk)) {
      const sameRows = sure ? prices.rows(m.ean!) : [];
      const catId = (catOk ? m.categoryId : null) ?? sameRows[0]?.categoryId ?? null;
      let catRows: PriceRow[] = [];
      if (catId && (catOk || sure) && opts.equivalents !== false) {
        catRows = catCache.get(catId) ?? prices.categoryRows(catId);
        catCache.set(catId, catRows);
      }
      const nameForBrand = sure ? (m.name ?? l.rawName) : (l.productNameHu || l.productName || l.rawName);
      const lock = brandLock(nameForBrand, m.categoryName ?? sameRows[0]?.categoryName ?? catRows[0]?.categoryName);
      if (sameRows.length > 0 || catRows.length > 0) counted = true;
      const qty = boughtQty([l.rawName, l.productNameHu, m.packSize], quantity, byUnit, sameRows[0]?.unit ?? catRows[0]?.unit);
      for (const [chain, p] of pricedByChain({
        sameRows, catRows, qty, quantity, weighed: byUnit,
        locked: lock.locked, brand: lock.brand, bio: isBio(nameForBrand), allow, paid: paid[index],
      })) priced.set(chain, { kind: p.kind, cost: p.cost, name: p.name });
    } else if (m?.ean) {
      unsure++;
    }
    // Web prices only stand in where Árfigyelő has nothing for the line;
    // exact offers (same model) always count.
    const web = !sure && !catOk ? (webBy.get(index) ?? []) : exact;
    if (web.length > 0) {
      const qty = boughtQty([l.rawName, l.productNameHu], quantity, byUnit, null);
      const best = new Map<string, number>();
      for (const w of web) {
        if (!allow(w.chain)) continue;
        let cost: number | null = null;
        if (qty && w.unit === qty.unit && w.packQty) cost = (w.price / w.packQty) * qty.amount;
        else if (qty && w.unit === qty.unit && w.unitPrice) cost = w.unitPrice * qty.amount;
        else if ((w.exact || !qty) && !byUnit) cost = w.price * quantity;
        if (cost == null || !(cost > 0) || cost >= (best.get(w.chain) ?? Infinity)) continue;
        best.set(w.chain, cost);
        priced.set(w.chain, { kind: "web", cost, name: w.name, url: w.url, fetchedAt: w.fetchedAt, ...(w.exact && { exact: true }) });
      }
    }
    if (priced.size > 0 && (!sure && !catOk || exact.length > 0)) counted = true;
    if (counted) identified++;
    if (priced.size === 0) return;
    for (const [chain, p] of priced) {
      const t = perChain.get(chain) ?? { paid: 0, cost: 0, lines: 0, same: 0, eq: 0, web: 0, items: [] };
      t.paid += paid[index];
      t.cost += p.cost;
      t.lines++;
      if (p.kind === "same") t.same++;
      else if (p.kind === "equivalent") t.eq++;
      else t.web++;
      t.items.push({ index, rawName: l.rawName, paid: round(paid[index]), cost: round(p.cost), kind: p.kind, name: p.name, url: p.url, fetchedAt: p.fetchedAt, ...(p.exact && { exact: true }) });
      perChain.set(chain, t);
    }
  });

  let best: BasketOption | null = null;
  for (const [chain, t] of perChain) {
    const saving = round(t.paid - t.cost);
    // Biggest saving wins; more lines covered breaks a tie.
    if (!best || saving > best.saving || (saving === best.saving && t.lines > best.lines)) {
      best = {
        chain, paid: round(t.paid), cost: round(t.cost), saving,
        percent: t.paid > 0 ? saving / t.paid : 0, lines: t.lines, of: identified,
        sameLines: t.same, equivalentLines: t.eq, webLines: t.web, items: t.items,
      };
    }
  }
  base.best = best;

  // The yearly figure only counts what gets bought again (consumables): no one
  // buys a TV every week. Kept items (durables, collectibles) get a one-off
  // "still on the table" figure instead: for each, the cheapest chain now.
  const oneOff = (index: number) => {
    const l = receipt.lines[index];
    if (!l?.category) return false;
    return lineKind({ ...l, category: l.category, unitPrice: l.unitPrice ?? l.lineTotal } as KindLine, receipt).kind !== "consumable";
  };
  let regular: { chain: string; saving: number } | null = null;
  const onTable = new Map<number, OneOff["items"][number]>();
  for (const [chain, t] of perChain) {
    let saving = 0;
    for (const it of t.items) {
      if (!oneOff(it.index)) saving += it.paid - it.cost;
      else if (it.paid > it.cost && it.paid - it.cost > (onTable.get(it.index)?.saving ?? 0)) {
        onTable.set(it.index, { index: it.index, rawName: it.rawName, chain, paid: it.paid, cost: it.cost, saving: it.paid - it.cost, name: it.name, url: it.url });
      }
    }
    if (saving > 0 && (!regular || saving > regular.saving)) regular = { chain, saving: round(saving) };
  }
  const items = [...onTable.values()].sort((a, b) => b.saving - a.saving);
  base.regular = regular;
  base.oneOff = items.length ? { saving: items.reduce((s, x) => s + x.saving, 0), items } : null;
  base.webCount = opts.web?.length ?? 0;
  base.state =
    grocery === 0
      ? "noMatches"
      : best
        ? best.saving > 0
          ? "ok"
          : "allCheapest"
        : unsure > 0 && identified === 0
          ? "unsureOnly"
          : "nothing";
  return base;
}

// The PriceCheck stored on the receipt: only when a competitor could price
// part of the basket, so a receipt with nothing checkable is never counted as
// "0 Ft overpaid".
// A receipt much older than the price data is compared at today's prices:
// shown on its card, but never counted in "Overpaid" or the yearly figure.
export const PRICECHECK_MAX_AGE_DAYS = 90;

export function priceCheckOf(r: SavingsReport, now = new Date()): PriceCheck | null {
  if (!r.best) return null;
  if (r.dataDate && days(r.dataDate, r.receiptDate) > PRICECHECK_MAX_AGE_DAYS) return null;
  return {
    overpaid: Math.max(0, r.best.saving),
    regular: r.regular?.saving ?? 0,
    oneOff: r.oneOff?.saving ?? 0,
    checkedAt: now.toISOString(),
    dataDate: r.dataDate,
    chain: r.best.chain,
  };
}

export const YEARLY_MIN_SPAN_DAYS = 28;

// What a checked receipt adds to the yearly figure: its consumable lines only.
// Older checks without the split count whole.
export const regularOf = (p: PriceCheck) => p.regular ?? p.overpaid;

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
