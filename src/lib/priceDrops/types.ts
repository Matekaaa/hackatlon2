// Price drop watcher: a product bought in the last 30 days that is now
// cheaper than what was paid for it. No AI: the same-EAN prices come from the
// Árfigyelő table, the maths is plain code.

// One receipt line, as the browser sends it for checking.
export type DropItem = {
  key: string; // itemKey(receiptId, index)
  ean: string | null; // trusted Árfigyelő match, or null
  chain: string; // where it was bought (chainName)
  rawName: string;
  paidEach: number; // what one piece cost, discounts netted off, Ft
  quantity: number;
  sample: boolean; // from a sample receipt: built-in demo prices apply
};

// A product that got cheaper.
export type PriceDrop = {
  key: string;
  chain: string; // where it is cheaper now (the store it was bought in)
  paidEach: number;
  nowEach: number;
  quantity: number;
  saving: number; // (paidEach - nowEach) * quantity, whole Ft
  percent: number; // saving / paid, 0..1
  source: "arfigyelo" | "demo";
  // The cheapest other chain, when it is cheaper still.
  elsewhere?: { chain: string; price: number } | null;
};

export type DropResult = { drops: PriceDrop[]; dataDate: string | null };
