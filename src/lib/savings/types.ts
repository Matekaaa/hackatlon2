// Savings report for one receipt (PRD F5). Computed in code from the
// Árfigyelő table and the receipt; no AI. Shared by server and browser.

export type SavingStatus =
  | "compared" // trusted match, 2+ chains list it: a real comparison
  | "single" // trusted match, but only one chain lists it
  | "unsure" // match under the threshold and not confirmed: not counted
  | "notListed" // no Árfigyelő product fits
  | "noPrice" // matched, but the table has no usable price
  | "foreignCurrency";

export type PriceRow = {
  ean: string;
  name: string;
  chain: string;
  minPrice: number | null; // pack price, "from"
  minUnitPrice: number | null; // per kg / l / db
  unit: string | null; // "kg" | "l" | "db"
  categoryId: string | null;
  packQty: number | null; // pack size in the base unit (kg, l or db)
};

export type SwapOption = {
  ean: string;
  name: string;
  chain: string;
  unitPrice: number; // per kg / l / db, "from"
  unit: string;
  saving: number; // whole forints, for the quantity bought
};

export type LineSaving = {
  index: number; // position on the receipt
  rawName: string;
  status: SavingStatus;
  paid: number; // after discount lines were netted off
  quantity: number;
  weighed: boolean;
  ownChain: string | null; // the receipt's chain if it is tracked
  cheapest?: { chain: string; price: number; byUnit: boolean }; // same product
  saving: number; // same-product saving, whole forints, never negative
  cheapestAlready: boolean; // saving 0 and the own chain is the cheapest
  goodPrice: boolean; // saving 0 and paid less than every listed price
  onlyAt?: string; // status "single": the one chain that lists it
  swaps: SwapOption[]; // best first, at most 3
};

export type SavingsState =
  | "ok" // overpaid > 0
  | "allCheapest" // compared lines, nothing cheaper elsewhere
  | "nothing" // grocery lines, but none comparable
  | "unsureOnly" // there are matches, all unsure
  | "noMatches" // no grocery lines or receipt not matched yet
  | "foreignCurrency";

export type SavingsReport = {
  dataDate: string | null; // Árfigyelő file date the prices come from
  receiptDate: string;
  staleDays: number; // days the receipt is older than the data (0 if newer)
  chains: string[] | null; // chain filter used (F14 hook)
  lineCount: number; // receipt.lines.length when computed
  state: SavingsState;
  overpaid: number; // same-product savings, whole forints
  percent: number; // overpaid / comparedPaid, 0..1
  comparedPaid: number; // what was paid on the compared lines
  swapSaving: number; // best swap on lines with no same-product saving
  cheaperAt: string[]; // chains where the cheaper prices were
  grocery: number; // lines that were looked up
  compared: number;
  single: number;
  unsure: number;
  notListed: number;
  receiptDiscount: number; // discount lines with no product above (negative)
  tracked: boolean; // the receipt's store is an Árfigyelő chain
  thinChain: string | null; // Aldi, Lidl or Penny
  lines: LineSaving[];
};

// Stored on the receipt; the ledger sums `overpaid` over checked receipts.
export type PriceCheck = {
  overpaid: number;
  checkedAt: string;
  dataDate?: string | null;
  compared?: number;
  swapSaving?: number;
};

export type Yearly = { amount: number; basis: "own" | "weekly"; receipts: number };
