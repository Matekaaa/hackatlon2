// Accounts on the SQLite back end: one user never sees another's rows, and a
// database from before accounts becomes the user "local".
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createSqliteData } from "../../src/lib/db.ts";
import type { ParsedReceipt } from "../../src/lib/receipt.ts";

type Sqlite = { DatabaseSync: new (f: string) => { exec(s: string): void; prepare(s: string): { run(...a: unknown[]): unknown; all(...a: unknown[]): unknown[] }; close(): void } };

const receipt = (store: string, total: number): ParsedReceipt => ({
  store,
  date: "2026-11-01",
  currency: "HUF",
  total,
  lines: [{ rawName: "TEJ 1L", productName: "Milk", quantity: 1, unitPrice: total, lineTotal: total, category: "dairy", guaranteeEnds: null }],
  linesSum: total,
  sumMatches: true,
  source: "mock",
});
const png = { data: new Uint8Array([1, 2, 3]), type: "image/png" };

function tempDb() {
  const dir = mkdtempSync(path.join(tmpdir(), "afterbuy-db-"));
  return { file: path.join(dir, "r.db"), done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("each user reaches only their own receipts, photos and settings", async () => {
  const t = tempDb();
  const db = createSqliteData(t.file);
  try {
    await db.saveReceipt("alice", "r1", receipt("Spar", 100), png);
    await db.saveReceipt("bob", "r2", receipt("Tesco", 200), null);
    assert.ok(await db.saveItemPhoto("alice", "r1", "TEJ 1L", png));
    await db.saveSettings("alice", { currency: "EUR", starred: ["x"] });

    assert.deepEqual((await db.listReceipts("alice")).map((r) => r.id), ["r1"]);
    assert.deepEqual((await db.listReceipts("bob")).map((r) => r.id), ["r2"]);
    assert.equal(await db.getReceipt("bob", "r1"), null);
    assert.equal(await db.getReceiptFile("bob", "r1"), null);
    assert.ok(await db.getReceiptFile("alice", "r1"));
    assert.equal(await db.getItemPhoto("bob", "r1", "TEJ 1L"), null);
    // Bob cannot add a photo to, change or delete Alice's receipt.
    assert.equal(await db.saveItemPhoto("bob", "r1", "TEJ 1L", png), null);
    assert.equal(await db.updateReceiptData("bob", "r1", receipt("X", 1)), false);
    await db.deleteReceipt("bob", "r1");
    await db.deleteAllReceipts("bob");
    assert.equal((await db.listReceipts("alice")).length, 1);
    assert.deepEqual(await db.getSettings("bob"), {});
    assert.equal((await db.getSettings("alice")).currency, "EUR");

    // Export holds only Alice's data; deleting her account leaves Bob alone.
    const ex = await db.exportAll("alice");
    assert.deepEqual(ex.receipts.map((r) => r.id), ["r1"]);
    assert.equal(ex.files.length, 2);
    await db.saveReceipt("bob", "r3", receipt("Aldi", 300), null);
    await db.deleteAccountData("alice");
    assert.equal((await db.listReceipts("alice")).length, 0);
    assert.deepEqual(await db.getSettings("alice"), {});
    assert.equal((await db.listReceipts("bob")).length, 1);
  } finally {
    db.close();
    t.done();
  }
});

test("the same receipt id can exist for two users", async () => {
  const t = tempDb();
  const db = createSqliteData(t.file);
  try {
    await db.saveReceipt("alice", "same", receipt("Spar", 100), null);
    await db.saveReceipt("bob", "same", receipt("Spar", 999), null);
    assert.equal((await db.getReceipt("alice", "same"))?.total, 100);
    assert.equal((await db.getReceipt("bob", "same"))?.total, 999);
  } finally {
    db.close();
    t.done();
  }
});

test("settings are validated before they are stored", async () => {
  const t = tempDb();
  const db = createSqliteData(t.file);
  try {
    await db.saveSettings("alice", { currency: "EUR", bogus: 1, lang: "xx" } as never);
    assert.deepEqual(await db.getSettings("alice"), { currency: "EUR" });
  } finally {
    db.close();
    t.done();
  }
});

test("a database from before accounts becomes the user local", async () => {
  const t = tempDb();
  const sqlite = process.getBuiltinModule("node:sqlite") as Sqlite;
  const old = new sqlite.DatabaseSync(t.file);
  old.exec(`CREATE TABLE receipts (id TEXT PRIMARY KEY, saved_at TEXT NOT NULL, store TEXT NOT NULL, date TEXT NOT NULL,
    total REAL NOT NULL, currency TEXT NOT NULL, data TEXT NOT NULL, file BLOB, file_type TEXT)`);
  old.exec(`CREATE TABLE item_photos (receipt_id TEXT NOT NULL, line_key TEXT NOT NULL, data BLOB NOT NULL, type TEXT NOT NULL,
    saved_at TEXT NOT NULL, PRIMARY KEY (receipt_id, line_key))`);
  old.prepare("INSERT INTO receipts VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
    "old1", "2026-01-01T00:00:00Z", "Spar", "2026-01-01", 100, "HUF", JSON.stringify(receipt("Spar", 100)), png.data, "image/png",
  );
  old.prepare("INSERT INTO item_photos VALUES (?, ?, ?, ?, ?)").run("old1", "TEJ 1L", png.data, "image/png", "2026-01-01T00:00:00Z");
  old.close();

  const db = createSqliteData(t.file);
  try {
    assert.deepEqual((await db.listReceipts("local")).map((r) => r.id), ["old1"]);
    assert.equal((await db.getReceiptFile("local", "old1"))?.type, "image/png");
    assert.ok(await db.getItemPhoto("local", "old1", "TEJ 1L"));
    assert.equal((await db.listReceipts("someone")).length, 0);
  } finally {
    db.close();
  }
  // Opening it again is a no-op.
  const again = createSqliteData(t.file);
  try {
    assert.equal((await again.listReceipts("local")).length, 1);
  } finally {
    again.close();
    t.done();
  }
});
