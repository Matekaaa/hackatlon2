// Cache of web price lookups (PRD F5b), in data/web-prices.db (or
// WEB_PRICES_DB_PATH). A result, or "nothing found", is reused for 24 hours.
// Server only.

import { mkdirSync } from "node:fs";
import path from "node:path";
import type { WebPrice } from "../savings/types.ts";

type Stmt = { run(...p: unknown[]): unknown; get(...p: unknown[]): unknown };
type Db = { exec(sql: string): void; prepare(sql: string): Stmt };

export const PARSER_VERSION = 1;
export const TTL_MS = 24 * 60 * 60 * 1000;
export type Cached = Omit<WebPrice, "index" | "rawName">;

let db: Db | null = null;
let openedPath = "";

function open(): Db {
  const file =
    process.env.WEB_PRICES_DB_PATH ||
    path.join(process.env.VERCEL ? "/tmp" : path.join(process.cwd(), "data"), "web-prices.db");
  if (db && openedPath === file) return db;
  const sqlite = process.getBuiltinModule("node:sqlite") as
    | { DatabaseSync: new (f: string) => Db }
    | undefined;
  if (!sqlite) throw new Error("The web price cache needs Node 22.13 or newer.");
  mkdirSync(path.dirname(file), { recursive: true });
  db = new sqlite.DatabaseSync(file);
  openedPath = file;
  db.exec(`CREATE TABLE IF NOT EXISTS web_cache (
    query TEXT NOT NULL, chain TEXT NOT NULL, result TEXT, fetched_at INTEGER NOT NULL,
    parser_version INTEGER NOT NULL, PRIMARY KEY (query, chain))`);
  return db;
}

// undefined: not cached (or stale); null: cached "nothing found".
export function getCached(query: string, chain: string, now = Date.now()): Cached | null | undefined {
  const row = open()
    .prepare("SELECT result, fetched_at, parser_version FROM web_cache WHERE query = ? AND chain = ?")
    .get(query, chain) as { result: string | null; fetched_at: number; parser_version: number } | undefined;
  if (!row || row.parser_version !== PARSER_VERSION || now - row.fetched_at > TTL_MS) return undefined;
  return row.result ? (JSON.parse(row.result) as Cached) : null;
}

export function putCached(query: string, chain: string, result: Cached | null, now = Date.now()) {
  open()
    .prepare("INSERT OR REPLACE INTO web_cache VALUES (?, ?, ?, ?, ?)")
    .run(query, chain, result ? JSON.stringify(result) : null, now, PARSER_VERSION);
}
