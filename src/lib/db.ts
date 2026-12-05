// SQLite back end, used when Supabase is not configured: local development
// without keys and the end-to-end tests. Every row belongs to a user
// (user_id); keys are (user_id, id) and (user_id, receipt_id, line_key).
// Through Node's built-in node:sqlite (Node 22.13+), in data/receipts.db (or
// RECEIPTS_DB_PATH). Server code only.
//
// A database from before accounts (no user_id) is migrated on open: every
// row becomes the user "local", so teammates' receipts survive.

import { mkdirSync } from "node:fs";
import path from "node:path";
import type { ParsedReceipt } from "./receipt.ts";
import { validateSettings, type Settings } from "./settings.ts";
import type { AccountExport, DataStore, FileBlob, StoredReceipt } from "./server/dataTypes.ts";

// The part of node:sqlite used here (its types ship with @types/node 22+).
type Statement = {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
};
type DatabaseSync = {
  exec(sql: string): void;
  prepare(sql: string): Statement;
  close(): void;
};
type SqliteModule = { DatabaseSync: new (file: string) => DatabaseSync };

export type { StoredReceipt } from "./server/dataTypes.ts";

export const defaultDbFile = () =>
  process.env.RECEIPTS_DB_PATH ||
  // The project folder is read-only on Vercel; /tmp is per instance.
  path.join(process.env.VERCEL ? "/tmp" : path.join(process.cwd(), "data"), "receipts.db");

const columns = (db: DatabaseSync, table: string) =>
  (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);

function migrate(db: DatabaseSync) {
  const old = columns(db, "receipts");
  if (old.length > 0 && !old.includes("user_id")) {
    db.exec("BEGIN");
    try {
      db.exec("ALTER TABLE receipts RENAME TO receipts_v1");
      createReceipts(db);
      db.exec(`INSERT INTO receipts (user_id, id, saved_at, store, date, total, currency, data, file, file_type)
               SELECT 'local', id, saved_at, store, date, total, currency, data, file, file_type FROM receipts_v1`);
      db.exec("DROP TABLE receipts_v1");
      if (columns(db, "item_photos").length > 0) {
        db.exec("ALTER TABLE item_photos RENAME TO item_photos_v1");
        createPhotos(db);
        db.exec(`INSERT INTO item_photos (user_id, receipt_id, line_key, data, type, saved_at)
                 SELECT 'local', receipt_id, line_key, data, type, saved_at FROM item_photos_v1`);
        db.exec("DROP TABLE item_photos_v1");
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
}

function createReceipts(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS receipts (
    user_id TEXT NOT NULL DEFAULT 'local',
    id TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    store TEXT NOT NULL,
    date TEXT NOT NULL,
    total REAL NOT NULL,
    currency TEXT NOT NULL,
    data TEXT NOT NULL,
    file BLOB,
    file_type TEXT,
    PRIMARY KEY (user_id, id)
  )`);
}

// F7: product photos, one per receipt line, keyed by the line's stable key
// (lineKey in src/lib/receipt.ts), not its index, which shifts on delete.
function createPhotos(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS item_photos (
    user_id TEXT NOT NULL DEFAULT 'local',
    receipt_id TEXT NOT NULL,
    line_key TEXT NOT NULL,
    data BLOB NOT NULL,
    type TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    PRIMARY KEY (user_id, receipt_id, line_key)
  )`);
}

function openFile(file: string): DatabaseSync {
  const sqlite = process.getBuiltinModule("node:sqlite") as SqliteModule | undefined;
  if (!sqlite) throw new Error("The receipt database needs Node 22.13 or newer.");
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new sqlite.DatabaseSync(file);
  migrate(db);
  createReceipts(db);
  createPhotos(db);
  db.exec(`CREATE TABLE IF NOT EXISTS user_settings (
    user_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`);
  return db;
}

type Row = { id: string; saved_at: string; data: string; file_type: string | null };
const toReceipt = (row: Row): StoredReceipt => ({
  ...(JSON.parse(row.data) as ParsedReceipt),
  id: row.id,
  savedAt: row.saved_at,
  fileType: row.file_type,
});

// A data store on one SQLite file. The file is opened on first use.
export function createSqliteData(file: string = defaultDbFile()): DataStore & { close(): void } {
  let db: DatabaseSync | null = null;
  const open = () => (db ??= openFile(file));
  const q = (sql: string) => open().prepare(sql);

  const listReceipts = (userId: string) =>
    (q("SELECT id, saved_at, data, file_type FROM receipts WHERE user_id = ? ORDER BY date DESC").all(userId) as Row[]).map(toReceipt);
  const getReceipt = (userId: string, id: string) => {
    const row = q("SELECT id, saved_at, data, file_type FROM receipts WHERE user_id = ? AND id = ?").get(userId, id) as Row | undefined;
    return row ? toReceipt(row) : null;
  };
  const getSettings = (userId: string): Settings => {
    const row = q("SELECT data FROM user_settings WHERE user_id = ?").get(userId) as { data: string } | undefined;
    if (!row) return {};
    try {
      return validateSettings(JSON.parse(row.data));
    } catch {
      return {};
    }
  };
  const deleteAll = (userId: string) => {
    q("DELETE FROM receipts WHERE user_id = ?").run(userId);
    q("DELETE FROM item_photos WHERE user_id = ?").run(userId);
  };

  return {
    close() {
      db?.close();
      db = null;
    },
    async listReceipts(userId) {
      return listReceipts(userId);
    },
    async getReceipt(userId, id) {
      return getReceipt(userId, id);
    },
    async saveReceipt(userId, id, r, f) {
      q(`INSERT OR REPLACE INTO receipts
         (user_id, id, saved_at, store, date, total, currency, data, file, file_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        userId, id, new Date().toISOString(), r.store, r.date, r.total, r.currency,
        JSON.stringify(r), f?.data ?? null, f?.type ?? null,
      );
    },
    async updateReceiptData(userId, id, r) {
      if (!getReceipt(userId, id)) return false;
      q("UPDATE receipts SET data = ?, total = ? WHERE user_id = ? AND id = ?").run(JSON.stringify(r), r.total, userId, id);
      return true;
    },
    async deleteReceipt(userId, id) {
      q("DELETE FROM receipts WHERE user_id = ? AND id = ?").run(userId, id);
      q("DELETE FROM item_photos WHERE user_id = ? AND receipt_id = ?").run(userId, id);
    },
    async deleteAllReceipts(userId) {
      deleteAll(userId);
    },
    async getReceiptFile(userId, id) {
      const row = q("SELECT file, file_type FROM receipts WHERE user_id = ? AND id = ?").get(userId, id) as
        | { file: Uint8Array | null; file_type: string | null }
        | undefined;
      return row?.file && row.file_type ? { data: row.file, type: row.file_type } : null;
    },
    async saveItemPhoto(userId, receiptId, lineKey, photo: FileBlob) {
      if (!getReceipt(userId, receiptId)) return null;
      const savedAt = new Date().toISOString();
      q(`INSERT OR REPLACE INTO item_photos (user_id, receipt_id, line_key, data, type, saved_at)
         VALUES (?, ?, ?, ?, ?, ?)`).run(userId, receiptId, lineKey, photo.data, photo.type, savedAt);
      return savedAt;
    },
    async getItemPhoto(userId, receiptId, lineKey) {
      const row = q("SELECT data, type FROM item_photos WHERE user_id = ? AND receipt_id = ? AND line_key = ?").get(
        userId, receiptId, lineKey,
      ) as { data: Uint8Array; type: string } | undefined;
      return row ? { data: row.data, type: row.type } : null;
    },
    async deleteItemPhoto(userId, receiptId, lineKey) {
      q("DELETE FROM item_photos WHERE user_id = ? AND receipt_id = ? AND line_key = ?").run(userId, receiptId, lineKey);
    },
    async getSettings(userId) {
      return getSettings(userId);
    },
    async saveSettings(userId, settings) {
      q(`INSERT OR REPLACE INTO user_settings (user_id, data, updated_at) VALUES (?, ?, ?)`).run(
        userId, JSON.stringify(validateSettings(settings)), new Date().toISOString(),
      );
    },
    async exportAll(userId): Promise<AccountExport> {
      const originals = q(
        "SELECT id, file_type, length(file) AS size FROM receipts WHERE user_id = ? AND file IS NOT NULL",
      ).all(userId) as { id: string; file_type: string; size: number }[];
      const photos = q("SELECT receipt_id, line_key, type, length(data) AS size FROM item_photos WHERE user_id = ?").all(
        userId,
      ) as { receipt_id: string; line_key: string; type: string; size: number }[];
      return {
        exportedAt: new Date().toISOString(),
        receipts: listReceipts(userId),
        settings: getSettings(userId),
        files: [
          ...originals.map((o) => ({ receiptId: o.id, kind: "original" as const, type: o.file_type, size: o.size })),
          ...photos.map((p) => ({ receiptId: p.receipt_id, kind: "photo" as const, lineKey: p.line_key, type: p.type, size: p.size })),
        ],
      };
    },
    async deleteAccountData(userId) {
      deleteAll(userId);
      q("DELETE FROM user_settings WHERE user_id = ?").run(userId);
    },
  };
}
