// Server-side database of every uploaded receipt: the parsed result and the
// original file (photo or PDF). SQLite through Node's built-in node:sqlite,
// in data/receipts.db (or RECEIPTS_DB_PATH). Server code only.
// node:sqlite needs Node 22.13 or newer; on older Node every call throws, and
// the scan route only logs it, so scanning keeps working.

import { mkdirSync } from "node:fs";
import path from "node:path";
import type { ParsedReceipt } from "./receipt";

// The part of node:sqlite used here (its types ship with @types/node 22+).
type Statement = {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
};
type DatabaseSync = {
  exec(sql: string): void;
  prepare(sql: string): Statement;
};
type SqliteModule = { DatabaseSync: new (file: string) => DatabaseSync };

export type StoredReceipt = ParsedReceipt & {
  id: string;
  savedAt: string;
  fileType: string | null;
};

let db: DatabaseSync | null = null;

function open() {
  if (db) return db;
  const file =
    process.env.RECEIPTS_DB_PATH ||
    // The project folder is read-only on Vercel; /tmp is per instance.
    path.join(process.env.VERCEL ? "/tmp" : path.join(process.cwd(), "data"), "receipts.db");
  const sqlite = process.getBuiltinModule("node:sqlite") as
    | SqliteModule
    | undefined;
  if (!sqlite) throw new Error("The receipt database needs Node 22.13 or newer.");
  mkdirSync(path.dirname(file), { recursive: true });
  db = new sqlite.DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS receipts (
    id TEXT PRIMARY KEY,
    saved_at TEXT NOT NULL,
    store TEXT NOT NULL,
    date TEXT NOT NULL,
    total REAL NOT NULL,
    currency TEXT NOT NULL,
    data TEXT NOT NULL,
    file BLOB,
    file_type TEXT
  )`);
  return db;
}

// Scanning the same receipt again replaces the stored copy.
export function saveReceipt(
  id: string,
  r: ParsedReceipt,
  file: { data: Buffer; type: string } | null,
) {
  open()
    .prepare(
      `INSERT OR REPLACE INTO receipts
       (id, saved_at, store, date, total, currency, data, file, file_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      new Date().toISOString(),
      r.store,
      r.date,
      r.total,
      r.currency,
      JSON.stringify(r),
      file?.data ?? null,
      file?.type ?? null,
    );
}

type Row = { id: string; saved_at: string; data: string; file_type: string | null };
const toReceipt = (row: Row): StoredReceipt => ({
  ...(JSON.parse(row.data) as ParsedReceipt),
  id: row.id,
  savedAt: row.saved_at,
  fileType: row.file_type,
});

export function listReceipts(): StoredReceipt[] {
  const rows = open()
    .prepare("SELECT id, saved_at, data, file_type FROM receipts ORDER BY date DESC")
    .all() as Row[];
  return rows.map(toReceipt);
}

export function getReceipt(id: string): StoredReceipt | null {
  const row = open()
    .prepare("SELECT id, saved_at, data, file_type FROM receipts WHERE id = ?")
    .get(id) as Row | undefined;
  return row ? toReceipt(row) : null;
}

export function getReceiptFile(id: string) {
  const row = open()
    .prepare("SELECT file, file_type FROM receipts WHERE id = ?")
    .get(id) as { file: Uint8Array | null; file_type: string | null } | undefined;
  return row?.file && row.file_type ? { data: row.file, type: row.file_type } : null;
}

// Replace the parsed data of a saved receipt, keeping its file.
export function updateReceiptData(id: string, r: ParsedReceipt) {
  open()
    .prepare("UPDATE receipts SET data = ?, total = ? WHERE id = ?")
    .run(JSON.stringify(r), r.total, id);
}

export function deleteReceipt(id: string) {
  open().prepare("DELETE FROM receipts WHERE id = ?").run(id);
}

export function deleteAllReceipts() {
  open().exec("DELETE FROM receipts");
}
