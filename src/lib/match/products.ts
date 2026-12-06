// Read side of the Árfigyelő table loaded by scripts/load-arfigyelo.ts into
// data/arfigyelo.db (or ARFIGYELO_DB_PATH). On Vercel the project folder is
// read-only, so the table lives in /tmp: ensureProducts() copies it there
// from the deployment (put in by `prebuild`) or downloads the daily file.
// Server only.
// Relative imports with .ts on purpose: the eval script runs this with Node.

import path from "node:path";
import { copyFileSync, existsSync } from "node:fs";
import { URL_DAILY, buildTable, downloadDaily } from "./load.ts";
import {
  abbreviations,
  formatPack,
  normalize,
  packFrom,
  packSimilarity,
  parsePack,
  searchWords,
  type Pack,
} from "./normalize.ts";
import type { MatchCandidate } from "./types.ts";
import { vocabOf } from "./gate.ts";

type Statement = {
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
};
type DatabaseSync = { prepare(sql: string): Statement; exec(sql: string): void };
type SqliteModule = {
  DatabaseSync: new (file: string, opts?: { readOnly?: boolean }) => DatabaseSync;
};

const projectDbPath = () => path.join(process.cwd(), "data", "arfigyelo.db");

export const arfigyeloDbPath = () =>
  process.env.ARFIGYELO_DB_PATH ||
  (process.env.VERCEL ? path.join("/tmp", "arfigyelo.db") : projectDbPath());

let loading: Promise<void> | null = null;

// Makes sure the table file exists before openProducts() is called. Copies
// the one shipped with the deployment, else downloads and builds it (a few
// seconds, once per server instance). Never throws: if it fails, the table
// stays missing and the callers answer "no_data" as before.
export async function ensureProducts(): Promise<void> {
  const file = arfigyeloDbPath();
  if (existsSync(file)) return;
  loading ??= (async () => {
    const shipped = projectDbPath();
    if (shipped !== file && existsSync(shipped)) {
      copyFileSync(shipped, file);
      console.log(`[arfigyelo] copied ${shipped} to ${file}`);
      return;
    }
    const t0 = Date.now();
    const { data, date } = await downloadDaily();
    const r = await buildTable(data, file, { date, source: URL_DAILY });
    console.log(`[arfigyelo] loaded ${r.rows} rows (file date ${date}) into ${file}, ${Date.now() - t0} ms`);
  })()
    .catch((e) => console.error("[arfigyelo] could not load the table", e))
    .finally(() => {
      loading = null;
    });
  await loading;
}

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
  category_name: string | null;
  chain: string;
  unit: string | null;
  pack_size: number | null;
  pack_unit: string | null;
  min_price: number | null;
  min_unit_price: number | null;
};

// packFit: the closer size fit (pack column or name) to the line's pack,
// 0 for another kind of unit, null when either side is unknown (gate.ts).
export type Scored = MatchCandidate & { score: number; pack: Pack | null; packFit?: number | null };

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
// Hungarian compounds are written both ways ("koktélparadicsom" and
// "koktél paradicsom"), so a word also hits the last part of a compound and
// a compound hits two name words written apart.
function wordHits(words: string[], nameWords: string[]): number {
  if (words.length === 0) return 0;
  const joined = nameWords.join("");
  let hit = 0;
  for (const w of words) {
    if (
      nameWords.some(
        (n) =>
          n.startsWith(w) ||
          abbreviations[n] === w || // "ts" in the name = "tesco" in the query
          (n.length >= Math.max(3, w.length * 0.6) && w.startsWith(n)) ||
          (w.length >= 4 && n.length > w.length && n.endsWith(w)),
      ) ||
      (w.length >= 8 && joined.includes(w))
    )
      hit += 1;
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
  // A little credit for names without much else in them, so the exact
  // "TS VÉRNARANCS 1KG" beats "TESCO FINEST VÉRNARANCS 1 kg".
  const precision = nTri.size ? inter / nTri.size : 0;
  const base = 0.55 * wordHits(qWords, nameWords) + 0.35 * cover + 0.1 * precision;
  // Receipt lines start with the brand or the product noun. A name that
  // does not contain that first word is a weak candidate ("Coors doboz" is
  // not "alufólia dobozos").
  return wordHits(qWords.slice(0, 1), nameWords) > 0 ? base : base * 0.6;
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
  const words = [...new Set(texts.flatMap((t) => searchWords(t)))];
  const asPrinted = [...new Set(texts.flatMap((t) => searchWords(t, false)))];
  if (words.length === 0) return [];
  const pack = texts.map(parsePack).find(Boolean) ?? null;

  // FTS prefilter: any 3-letter start of any word. Trigram FTS needs 3+ chars.
  const terms = [...new Set(words.filter((w) => w.length >= 3).map((w) => w.slice(0, Math.min(w.length, 5))))];
  if (terms.length === 0) return [];
  const query = terms.map((t) => `"${t.replace(/"/g, "")}"`).join(" OR ");
  const rows = d
    .prepare(
      `SELECT p.ean, p.name, p.name_norm, p.category_id, p.category_name, p.chain, p.unit, p.pack_size,
              p.pack_unit, p.min_price, p.min_unit_price
       FROM products_fts f JOIN products p ON p.rowid = f.rowid
       WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT 600`,
    )
    .all(query) as Row[];

  const qTri = trigrams(words.join(" "));
  const pTri = trigrams(asPrinted.join(" "));
  const best = new Map<string, number>(); // EAN -> text similarity
  for (const r of rows) {
    // Normalised here, not the stored name_norm, so a table loaded before a
    // change to normalize() still compares the same way.
    const norm = normalize(r.name);
    const sim = Math.max(similarity(words, qTri, norm), similarity(asPrinted, pTri, norm));
    best.set(r.ean, Math.max(best.get(r.ean) ?? 0, sim));
  }
  const shortlist = [...best].sort((a, b) => b[1] - a[1]).slice(0, limit * 5);

  const byEan = d.prepare(
    `SELECT ean, name, name_norm, category_id, category_name, chain, unit, pack_size, pack_unit,
            min_price, min_unit_price FROM products WHERE ean = ?`,
  );
  const out: Scored[] = [];
  for (const [ean, base] of shortlist) {
    const rs = byEan.all(ean) as Row[];
    if (rs.length === 0) continue;
    const here = chain ? rs.find((r) => sameChain(r.chain, chain)) : undefined;
    const r = here ?? rs.reduce((a, b) => ((a.min_price ?? 1e12) <= (b.min_price ?? 1e12) ? a : b));
    // The pack column can be the drained weight (340 g can -> 0.285 kg), so
    // the size printed in the name counts too; the closer one wins.
    const pCol = packFrom(r.pack_size, r.pack_unit);
    const pName = parsePack(r.name);
    const p = pCol ?? pName;
    const sims = [packSimilarity(pack, pCol), packSimilarity(pack, pName)].filter((x) => x != null);
    const ps = sims.length ? Math.max(...sims) : null;
    let score = base;
    if (ps != null) score += ps >= 0.98 ? 0.15 : ps >= 0.8 ? 0.05 : -0.1;
    // Same chain as the receipt first; Árfigyelő does not list everything a
    // chain sells, so other chains only lose a little.
    if (here) score += 0.05;
    else if (chain) score -= 0.05;
    out.push({
      ean,
      name: r.name,
      chain: r.chain,
      packSize: formatPack(p),
      minPrice: r.min_price,
      minUnitPrice: r.min_unit_price,
      unit: r.unit,
      categoryId: r.category_id,
      categoryName: r.category_name,
      chains: [...new Set(rs.map((x) => x.chain))],
      score: Math.max(0, score), // can pass 1 with the bonuses; ranks only
      pack: p,
      packFit: ps,
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, limit);
}

let vocab: { file: string; words: Set<string> } | null = null;

// Normalised words of every Árfigyelő category name, for the brand rule in
// gate.ts. Built once per server instance.
export function categoryVocab(): Set<string> {
  const d = openProducts();
  if (!d) return new Set();
  if (vocab?.file === openedPath) return vocab.words;
  const rows = d.prepare("SELECT DISTINCT category_name FROM products").all() as { category_name: string | null }[];
  vocab = { file: openedPath, words: vocabOf(rows.map((r) => r.category_name ?? "")) };
  return vocab.words;
}

// Is this store one of the chains in the table?
export function isTrackedChain(chain: string): boolean {
  const d = openProducts();
  if (!d) return false;
  const chains = d.prepare("SELECT DISTINCT chain FROM products").all() as { chain: string }[];
  return chains.some((c) => sameChain(c.chain, chain));
}
