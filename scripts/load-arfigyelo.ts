// Loads the Árfigyelő daily price table into data/arfigyelo.db (PRD "Data
// sources"). Run: npm run data:arfigyelo [-- <local .xlsx>] [--date YYYY-MM-DD]
// Without a path it downloads the daily file. Re-running replaces the data.
// Set ARFIGYELO_DB_PATH to write somewhere else.
// --if-stale: do nothing when the table was loaded less than a day ago.
// --soft: on failure, warn and exit 0 (used before `npm run dev`/`start`,
//   so a missing network never stops the app; the old table, if any, stays).

import { existsSync, mkdirSync, rmSync, statSync, writeFileSync, renameSync } from "node:fs";
import path from "node:path";
import { readSheet } from "read-excel-file/node";
import { normalize } from "../src/lib/match/normalize.ts";

// node:sqlite, loaded like src/lib/db.ts does (its types need @types/node 22+).
type Stmt = { run(...p: unknown[]): unknown; get(...p: unknown[]): unknown; all(...p: unknown[]): unknown[] };
type Db = { exec(sql: string): void; prepare(sql: string): Stmt; close(): void };
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as {
  DatabaseSync: new (file: string) => Db;
};

const URL_DAILY =
  "https://cdnarfigyeloprodweu.azureedge.net/excel/arfigyelo_napi_termekadatok.xlsx";

const args = process.argv.slice(2);
const dateArg = args.includes("--date") ? args[args.indexOf("--date") + 1] : null;
const fileArg = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--date") ?? null;
const ifStale = args.includes("--if-stale");
const soft = args.includes("--soft");
const DAY_MS = 24 * 60 * 60 * 1000;
const out =
  process.env.ARFIGYELO_DB_PATH || path.join(process.cwd(), "data", "arfigyelo.db");

type Col =
  | "ean" | "name" | "category_id" | "category_name" | "chain" | "unit" | "pack_size"
  | "min_price" | "max_price" | "min_unit_price" | "max_unit_price"
  | "chain_count" | "store_count" | "chain_store_total";

// Header text (normalised) -> column. Checked in this order, first hit wins,
// so the unit-price rules come before the price rules.
const rules: [Col, RegExp][] = [
  ["ean", /\bean\b|vonalkod|gtin|termek ?azonosito/],
  ["category_id", /kategoria.*(azonosito|\bid\b|kod)|kategoria ?id/],
  ["category_name", /kategoria/],
  ["min_unit_price", /(min|legalacsonyabb|also).*egysegar|egysegar.*(min|legalacsonyabb)/],
  ["max_unit_price", /(max|legmagasabb|felso).*egysegar|egysegar.*(max|legmagasabb)/],
  ["min_price", /(min|legalacsonyabb|also).*\bar\b|\bar\b.*(min|legalacsonyabb)/],
  ["max_price", /(max|legmagasabb|felso).*\bar\b|\bar\b.*(max|legmagasabb)/],
  ["chain_store_total", /(osszes|teljes).*(bolt|uzlet)|(bolt|uzlet).*(osszes|teljes)|lanc.*(bolt|uzlet).*szam/],
  ["chain_count", /hany.*lanc|lanc.*(szam|db)|(szam|db).*lanc/],
  ["store_count", /hany.*bolt|(bolt|uzlet).*(szam|db)|(szam|db).*(bolt|uzlet)/],
  ["chain", /lanc|kereskedo|halozat|aruhaz/],
  ["pack_size", /kiszereles|mennyiseg|meret/],
  ["unit", /mertekegyseg|egyseg/],
  ["name", /nev|megnevezes|termek/],
];
const required: Col[] = ["ean", "name", "chain", "min_price"];

function mapHeader(header: string[]): Partial<Record<Col, number>> {
  const map: Partial<Record<Col, number>> = {};
  header.forEach((h, i) => {
    const t = normalize(String(h ?? ""));
    const hit = rules.find(([col, re]) => map[col] == null && re.test(t));
    if (hit) map[hit[0]] = i;
  });
  return map;
}

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown) => (v == null ? null : String(v).trim() || null);

async function getFile(): Promise<{ file: string; date: string }> {
  if (fileArg) {
    const date = dateArg ?? statSync(fileArg).mtime.toISOString().slice(0, 10);
    return { file: fileArg, date };
  }
  console.log(`Downloading ${URL_DAILY}`);
  const res = await fetch(URL_DAILY);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  const tmp = path.join(path.dirname(out), "arfigyelo-download.xlsx");
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
  const lm = res.headers.get("last-modified");
  const date = dateArg ?? (lm ? new Date(lm).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
  return { file: tmp, date };
}

// When the table was last loaded, from its meta table; null if none.
function loadedAt(): Date | null {
  if (!existsSync(out)) return null;
  try {
    const db = new DatabaseSync(out);
    const row = db.prepare("SELECT value FROM meta WHERE key = 'loaded_at'").get() as { value: string } | undefined;
    db.close();
    return row ? new Date(row.value) : null;
  } catch {
    return null;
  }
}

async function main() {
  if (ifStale && !fileArg) {
    const at = loadedAt();
    if (at && Date.now() - at.getTime() < DAY_MS) {
      console.log(`Árfigyelő table is fresh (loaded ${at.toISOString()}).`);
      return;
    }
  }
  const { file, date } = await getFile();
  const rows = (await readSheet(file)) as unknown[][];
  // The header is the first row in which every required column is found.
  const headerAt = rows
    .slice(0, 20)
    .findIndex((r) => required.every((c) => mapHeader(r.map((x) => String(x ?? "")))[c] != null));
  if (headerAt < 0) {
    console.error("First rows:", rows.slice(0, 3));
    throw new Error(`No header row with columns ${required.join(", ")} found.`);
  }
  const header = rows[headerAt].map((c) => String(c ?? ""));
  const map = mapHeader(header);
  console.log("Columns:");
  header.forEach((h, i) => {
    const col = Object.entries(map).find(([, j]) => j === i)?.[0] ?? "(unused)";
    console.log(`  ${i}: ${h} -> ${col}`);
  });
  const missing = required.filter((c) => map[c] == null);
  if (missing.length) throw new Error(`Could not find columns: ${missing.join(", ")}`);

  const tmpDb = `${out}.tmp`;
  rmSync(tmpDb, { force: true });
  mkdirSync(path.dirname(out), { recursive: true });
  const db = new DatabaseSync(tmpDb);
  db.exec(`
    CREATE TABLE products (
      ean TEXT NOT NULL, name TEXT NOT NULL, name_norm TEXT NOT NULL,
      category_id TEXT, category_name TEXT, chain TEXT NOT NULL,
      unit TEXT, pack_size REAL, pack_unit TEXT,
      min_price REAL, max_price REAL, min_unit_price REAL, max_unit_price REAL,
      chain_count INTEGER, store_count INTEGER, chain_store_total INTEGER
    );
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
  `);
  const ins = db.prepare(`INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const get = (r: unknown[], c: Col) => (map[c] == null ? null : r[map[c]!]);
  let n = 0;
  db.exec("BEGIN");
  for (const r of rows.slice(headerAt + 1)) {
    const ean = str(get(r, "ean"));
    const name = str(get(r, "name"));
    const chain = str(get(r, "chain"));
    if (!ean || !name || !chain) continue;
    // Pack size may be one cell ("0,5 l") or a number plus a unit column.
    const rawPack = get(r, "pack_size");
    let packSize = num(rawPack);
    let packUnit = str(get(r, "unit"));
    const m = typeof rawPack === "string" ? rawPack.replace(",", ".").match(/^\s*([\d.]+)\s*([a-zA-Z]+)\s*$/) : null;
    if (m) {
      packSize = parseFloat(m[1]);
      packUnit = m[2];
    }
    ins.run(
      ean, name, normalize(name), str(get(r, "category_id")), str(get(r, "category_name")), chain,
      str(get(r, "unit")), packSize, packUnit,
      num(get(r, "min_price")), num(get(r, "max_price")),
      num(get(r, "min_unit_price")), num(get(r, "max_unit_price")),
      num(get(r, "chain_count")), num(get(r, "store_count")), num(get(r, "chain_store_total")),
    );
    n++;
  }
  db.exec("COMMIT");
  db.exec(`
    CREATE INDEX products_ean ON products(ean);
    CREATE INDEX products_chain ON products(chain);
    CREATE VIRTUAL TABLE products_fts USING fts5(name_norm, content='products', content_rowid='rowid', tokenize='trigram');
    INSERT INTO products_fts(products_fts) VALUES ('rebuild');
  `);
  const meta = db.prepare("INSERT INTO meta VALUES (?, ?)");
  meta.run("file_date", date);
  meta.run("rows", String(n));
  meta.run("loaded_at", new Date().toISOString());
  meta.run("source", fileArg ? path.basename(fileArg) : URL_DAILY);
  const eans = (db.prepare("SELECT COUNT(DISTINCT ean) n FROM products").get() as { n: number }).n;
  const chains = db.prepare("SELECT chain, COUNT(*) n FROM products GROUP BY chain ORDER BY n DESC").all() as { chain: string; n: number }[];
  db.close();
  renameSync(tmpDb, out);

  console.log(`\nLoaded ${n} rows, ${eans} products (EAN), file date ${date}, into ${out}`);
  console.log(chains.map((c) => `  ${c.chain}: ${c.n}`).join("\n"));
  console.log("\nFirst rows as read:");
  rows.slice(headerAt + 1, headerAt + 6).forEach((r) => console.log("  " + JSON.stringify(r)));
}

main().catch((e) => {
  const msg = e instanceof Error ? e.message : String(e);
  if (soft) {
    console.warn(`Árfigyelő refresh skipped: ${msg}. ${loadedAt() ? "Keeping the table already loaded." : "Matching stays off until it loads."}`);
    process.exit(0);
  }
  console.error(msg);
  process.exit(1);
});
