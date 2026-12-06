// Savings report for one receipt (PRD F5). Computed in code from the
// Árfigyelő table and the receipt; no AI. Shared by server and browser.
// The report answers one question: which other retailer would make the
// whole basket cheapest, and how much would that save.

export type PriceRow = {
  ean: string;
  name: string;
  chain: string;
  minPrice: number | null; // pack price, "from"
  minUnitPrice: number | null; // per kg / l / db
  unit: string | null; // "kg" | "l" | "db"
  categoryId?: string | null;
  categoryName?: string | null;
  packQty?: number | null; // pack size in the unit above (kg, l or db)
};

// A price found on a retailer webshop for a line with no Árfigyelő match.
// Labelled as a web price everywhere it is shown (PRD F5b).
export type WebPrice = {
  index: number; // line on the receipt
  rawName: string;
  chain: string;
  name: string; // product as the shop calls it
  price: number; // shelf price of the pack, Ft
  unit?: "kg" | "l" | "db" | null;
  packQty?: number | null; // pack size in `unit`
  unitPrice?: number | null; // Ft per `unit`, as shown by the shop
  url: string;
  fetchedAt: string; // ISO time
  fuzzy?: boolean; // picked by word overlap, not by the AI rerank
  // The very same product (same model code), checked by hand: prices the line
  // even when Árfigyelő has no match for it (built-in sample offers only).
  exact?: boolean;
};

// How one line was priced at the suggested chain.
export type PricedItem = {
  index: number;
  rawName: string;
  paid: number;
  cost: number;
  kind: "same" | "equivalent" | "web";
  name: string; // the product it was priced against
  url?: string;
  fetchedAt?: string;
  exact?: boolean; // a web price for the very same product: no "≈"
};

// What the lines of this receipt that a competitor lists would cost there.
export type BasketOption = {
  chain: string;
  paid: number; // what the customer paid for those lines
  cost: number; // what the same lines cost at `chain`, "from" prices
  saving: number; // paid - cost, whole forints (negative: dearer)
  percent: number; // saving / paid
  lines: number; // lines that could be priced at that chain
  of: number; // lines that could be priced anywhere
  sameLines: number; // priced with the same product
  equivalentLines: number; // priced with an equivalent product
  webLines: number; // priced with a web price
  items: PricedItem[]; // how each of those lines was priced
};

export type SavingsState =
  | "ok" // a competitor is cheaper for the basket
  | "allCheapest" // no competitor is cheaper
  | "nothing" // grocery lines, but no competitor lists any of them
  | "unsureOnly" // there are matches, all unsure
  | "noMatches" // no grocery lines or receipt not matched yet
  | "foreignCurrency";

export type SavingsReport = {
  dataDate: string | null; // Árfigyelő file date the prices come from
  receiptDate: string;
  staleDays: number; // days the receipt is older than the data (0 if newer)
  chains: string[] | null; // chain filter used (F14 hook)
  lineCount: number; // receipt.lines.length when computed
  webCount?: number; // web prices used, to know when the report is stale
  lines: { index: number; rawName: string }[]; // lines that were looked up
  state: SavingsState;
  best: BasketOption | null; // the cheapest competitor for the whole basket
  tracked: boolean; // the receipt's store is an Árfigyelő chain
  thinChain: string | null; // Aldi, Lidl or Penny
  // Consumable lines only: the chain where they cost least, and the saving.
  // The yearly figure comes from this ("if you shop like this every week").
  regular?: { chain: string; saving: number } | null;
  // Kept items (durables, collectibles): one-off, never annualised.
  oneOff?: OneOff | null;
};

// "Still on the table": kept items cheaper elsewhere now, each at its own
// cheapest chain.
export type OneOff = {
  saving: number;
  items: { index: number; rawName: string; chain: string; paid: number; cost: number; saving: number; name: string; url?: string }[];
};

// Stored on the receipt; the ledger sums `overpaid` over checked receipts.
// `overpaid` is what the best alternative retailer would have saved.
export type PriceCheck = {
  overpaid: number;
  regular?: number; // consumable lines only: what the yearly figure uses
  oneOff?: number; // kept items: "still on the table", one-off
  checkedAt: string;
  dataDate?: string | null;
  chain?: string | null;
};

export type Yearly = { amount: number; basis: "own" | "weekly"; receipts: number };
