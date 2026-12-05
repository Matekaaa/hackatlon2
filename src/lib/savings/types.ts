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
};

// What the lines of this receipt that a competitor lists would cost there.
export type BasketOption = {
  chain: string;
  paid: number; // what the customer paid for those lines
  cost: number; // what the same lines cost at `chain`, "from" prices
  saving: number; // paid - cost, whole forints (negative: dearer)
  percent: number; // saving / paid
  lines: number; // lines that chain lists
  of: number; // lines that could be priced anywhere (trusted matches)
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
  lines: { index: number; rawName: string }[]; // lines that were looked up
  state: SavingsState;
  best: BasketOption | null; // the cheapest competitor for the whole basket
  tracked: boolean; // the receipt's store is an Árfigyelő chain
  thinChain: string | null; // Aldi, Lidl or Penny
};

// Stored on the receipt; the ledger sums `overpaid` over checked receipts.
// `overpaid` is what the best alternative retailer would have saved.
export type PriceCheck = {
  overpaid: number;
  checkedAt: string;
  dataDate?: string | null;
  chain?: string | null;
};

export type Yearly = { amount: number; basis: "own" | "weekly"; receipts: number };
