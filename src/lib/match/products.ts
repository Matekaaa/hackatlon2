// Read side of the Árfigyelő table loaded by scripts/load-arfigyelo.ts into
// data/arfigyelo.db (or ARFIGYELO_DB_PATH). Server only.
// Relative imports with .ts on purpose: the eval script runs this with Node.

import path from "node:path";
import { existsSync } from "node:fs";
import {
  formatPack,
  normalize,
  packFrom,
  packSimilarity,
  parsePack,
  searchWords,
  type Pack,
} from "./normalize.ts";
import type { MatchCandidate } from "./types.ts";

type Statement = {
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
};
type DatabaseSync = { prepare(sql: string): Statement; exec(sql: string): void };
type SqliteModule = {
  DatabaseSync: new (file: string, opts?: { readOnly?: boolean }) => DatabaseSync;
};

export const arfigyeloDbPath = () =>
  process.env.ARFIGYELO_DB_PATH || path.join(process.cwd(), "data", "arfigyelo.db");

let db: DatabaseSync | null = null;
let openedPath = "";

export function openProducts(): DatabaseSync | null {
  const file = arfigyeloDbPath();
  if (db && openedPath === file) return db;
  if (!existsSync(file)) return null;
  const sqlite = process.getBuiltinModule("node:sqlite") as SqliteModule | undefined;
  if (!sqlite) throw new Error("The Árfigyelő table needs Node 22.13 or newer.");
  db = new sqlite.DatabaseSync(file, { readOnly: true });
  openedPath = file;
  return db;
}

export type DataInfo = { fileDate: string | null; rows: number; loadedAt: string };

export function dataInfo(): DataInfo | null {
  const d = openProducts();
  if (!d) return null;
  const rows = d.prepare("SELECT key, value FROM meta").all() as { key: string; value: string }[];
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { fileDate: m.file_date ?? null, rows: Number(m.rows ?? 0), loadedAt: m.loaded_at ?? "" };
}

type Row = {
  ean: string;
  name: string;
  name_norm: string;
  category_id: string | null;
  chain: string;
  unit: string | null;
  pack_size: number | null;
  pack_unit: string | null;
  min_price: number | null;
  min_unit_price: number | null;
};

export type Scored = MatchCandidate & { score: number; pack: Pack | null };

// Character trigrams of a normalised string, for a similarity score that
// survives receipt truncation ("TEJF" vs "tejfol").
function trigrams(s: string): Set<string> {
  const t = ` ${s} `;
  const out = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  return out;
}

// Share of query words that start a word of the name (or are long enough
// and appear inside it). Receipts cut words short, so prefixes count fully.
function wordHits(words: string[], nameWords: string[]): number {
  if (words.length === 0) return 0;
  let hit = 0;
  for (const w of words) {
    if (nameWords.some((n) => n.startsWith(w) || (n.length >= 3 && w.startsWith(n)))) hit += 1;
    else if (w.length >= 4 && nameWords.some((n) => n.includes(w))) hit += 0.7;
  }
  return hit / words.length;
}

function similarity(qWords: string[], qTri: Set<string>, nameNorm: string) {
  const nameWords = nameNorm.split(" ");
  const nTri = trigrams(nameNorm);
  let inter = 0;
  for (const g of qTri) if (nTri.has(g)) inter++;
  // How much of the query is covered (receipt names are short, product
  // names are long), not plain Jaccard.
  const cover = qTri.size ? inter / qTri.size : 0;
  return 0.6 * wordHits(qWords, nameWords) + 0.4 * cover;
}

const sameChain = (a: string, b: string) => normalize(a) === normalize(b);

// Top candidates for one receipt line. `texts` are the names to search
// with (as printed, and Gemini's readable Hungarian name).
export function findCandidates(
  texts: string[],
  chain: string | null,
  limit = 10,
): Scored[] {
  const d = openProducts();
  if (!d) return [];
  const words = [...new Set(texts.flatMap(searchWords))];
  if (words.length === 0) return [];
  const pack = texts.map(parsePack).find(Boolean) ?? null;

  // FTS prefilter: any 3-letter start of any word. Trigram FTS needs 3+ chars.
  const terms = [...new Set(words.filter((w) => w.length >= 3).map((w) => w.slice(0, Math.min(w.length, 5))))];
  if (terms.length === 0) return [];
  const query = terms.map((t) => `"${t.replace(/"/g, "")}"`).join(" OR ");
  const rows = d
    .prepare(
      `SELECT p.ean, p.name, p.name_norm, p.category_id, p.chain, p.unit, p.pack_size,
              p.pack_unit, p.min_price, p.min_unit_price
       FROM products_fts f JOIN products p ON p.rowid = f.rowid
       WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT 600`,
    )
    .all(query) as Row[];

  const qTri = trigrams(words.join(" "));
  const best = new Map<string, number>(); // EAN -> text similarity
  for (const r of rows) {
    if (!best.has(r.ean)) best.set(r.ean, similarity(words, qTri, r.name_norm));
  }
  const shortlist = [...best].sort((a, b) => b[1] - a[1]).slice(0, limit * 3);

  const byEan = d.prepare(
    `SELECT ean, name, name_norm, category_id, chain, unit, pack_size, pack_unit,
            min_price, min_unit_price FROM products WHERE ean = ?`,
  );
  const out: Scored[] = [];
  for (const [ean, base] of shortlist) {
    const rs = byEan.all(ean) as Row[];
    if (rs.length === 0) continue;
    const here = chain ? rs.find((r) => sameChain(r.chain, chain)) : undefined;
    const r = here ?? rs.reduce((a, b) => ((a.min_price ?? 1e12) <= (b.min_price ?? 1e12) ? a : b));
    const p = packFrom(r.pack_size, r.pack_unit) ?? parsePack(r.name);
    const ps = packSimilarity(pack, p);
    let score = base;
    if (ps != null) score += ps >= 0.98 ? 0.15 : ps >= 0.8 ? 0.05 : -0.1;
    if (here) score += 0.05;
    out.push({
      ean,
      name: r.name,
      chain: r.chain,
      packSize: formatPack(p),
      minPrice: r.min_price,
      minUnitPrice: r.min_unit_price,
      unit: r.unit,
      categoryId: r.category_id,
      chains: [...new Set(rs.map((x) => x.chain))],
      score: Math.max(0, score), // can pass 1 with the bonuses; ranks only
      pack: p,
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, limit);
}

// Is this store one of the chains in the table?
export function isTrackedChain(chain: string): boolean {
  const d = openProducts();
  if (!d) return false;
  const chains = d.prepare("SELECT DISTINCT chain FROM products").all() as { chain: string }[];
  return chains.some((c) => sameChain(c.chain, chain));
}
