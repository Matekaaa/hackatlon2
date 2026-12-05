// Price lookups in the Árfigyelő table loaded by scripts/load-arfigyelo.ts.
// Server only. Relative .ts imports: the eval script runs this with Node.

import { isTrackedChain, openProducts } from "../match/products.ts";
import type { Prices } from "./report.ts";
import type { PriceRow } from "./types.ts";

type Row = {
  ean: string;
  name: string;
  chain: string;
  min_price: number | null;
  min_unit_price: number | null;
  unit: string | null;
};

const toRow = (r: Row): PriceRow => ({
  ean: r.ean,
  name: r.name,
  chain: r.chain,
  minPrice: r.min_price,
  minUnitPrice: r.min_unit_price,
  unit: r.unit,
});

// null when the table is not loaded.
export function tablePrices(): Prices | null {
  const d = openProducts();
  if (!d) return null;
  const byEan = d.prepare("SELECT ean, name, chain, min_price, min_unit_price, unit FROM products WHERE ean = ?");
  return {
    rows: (ean) => (byEan.all(ean) as Row[]).map(toRow),
    isTracked: isTrackedChain,
  };
}
