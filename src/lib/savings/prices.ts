// Price lookups in the Árfigyelő table loaded by scripts/load-arfigyelo.ts.
// Server only. Relative .ts imports: the eval script runs this with Node.

import { isTrackedChain, openProducts } from "../match/products.ts";
import { packFrom, parsePack } from "../match/normalize.ts";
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
  pack_size: number | null;
  pack_unit: string | null;
};

// Pack in the base unit of the unit price (kg, l or db). The column can be a
// drained weight, but the unit price is computed from it, so it is the
// consistent choice; the size in the name is the fallback.
function packQty(r: Row): number | null {
  const p = packFrom(r.pack_size, r.pack_unit) ?? parsePack(r.name);
  return p ? (p.unit === "db" ? p.qty : p.qty / 1000) : null;
}

const toRow = (r: Row): PriceRow => ({
  ean: r.ean,
  name: r.name,
  chain: r.chain,
  minPrice: r.min_price,
  minUnitPrice: r.min_unit_price,
  unit: r.unit,
  categoryId: r.category_id,
  packQty: packQty(r),
});

const COLS = "ean, name, chain, min_price, min_unit_price, unit, category_id, pack_size, pack_unit";

// null when the table is not loaded.
export function tablePrices(): Prices | null {
  const d = openProducts();
  if (!d) return null;
  const byEan = d.prepare(`SELECT ${COLS} FROM products WHERE ean = ?`);
  const inCategory = d.prepare(
    `SELECT ${COLS} FROM products
     WHERE category_id = ? AND ean != ? AND unit = ? AND min_unit_price > 0 AND min_unit_price <= ?
     ORDER BY min_unit_price LIMIT 60`,
  );
  return {
    rows: (ean) => (byEan.all(ean) as Row[]).map(toRow),
    swaps: (categoryId, excludeEan, unit, maxUnitPrice) =>
      (inCategory.all(categoryId, excludeEan, unit, maxUnitPrice) as Row[]).map(toRow),
    isTracked: isTrackedChain,
  };
}
