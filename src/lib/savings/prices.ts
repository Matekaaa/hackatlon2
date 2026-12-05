// Price lookups in the Árfigyelő table loaded by scripts/load-arfigyelo.ts.
// Server only. Relative .ts imports: the eval script runs this with Node.

import { isTrackedChain, openProducts } from "../match/products.ts";
import { packFrom, parsePack } from "../match/normalize.ts";
import { packToQty } from "./equivalents.ts";
import type { Prices } from "./report.ts";
import type { PriceRow } from "./types.ts";

type Row = {
  ean: string;
  name: string;
  chain: string;
  min_price: number | null;
  min_unit_price: number | null;
  unit: string | null;
  category_id: string | null;
  category_name: string | null;
  pack_size: number | null;
  pack_unit: string | null;
};

const toRow = (r: Row): PriceRow => ({
  ean: r.ean,
  name: r.name,
  chain: r.chain,
  minPrice: r.min_price,
  minUnitPrice: r.min_unit_price,
  unit: r.unit,
  categoryId: r.category_id,
  categoryName: r.category_name,
  packQty: packKg(r),
});

// Pack size in the row's unit (kg, l or db), from the size columns or the name.
function packKg(r: Row): number | null {
  const p = packFrom(r.pack_size, r.pack_unit) ?? parsePack(r.name);
  return p ? packToQty(p).amount : null;
}

// null when the table is not loaded.
export function tablePrices(): Prices | null {
  const d = openProducts();
  if (!d) return null;
  const COLS = "ean, name, chain, min_price, min_unit_price, unit, category_id, category_name, pack_size, pack_unit";
  const byEan = d.prepare(`SELECT ${COLS} FROM products WHERE ean = ?`);
  const byCategory = d.prepare(`SELECT ${COLS} FROM products WHERE category_id = ? AND min_unit_price > 0`);
  return {
    rows: (ean) => (byEan.all(ean) as Row[]).map(toRow),
    categoryRows: (id) => (byCategory.all(id) as Row[]).map(toRow),
    isTracked: isTrackedChain,
  };
}
