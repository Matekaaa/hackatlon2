// Settings that follow the user, and moving a browser's old data into an account.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { MAX_SETTINGS_BYTES, mergeSettings, validateSettings } from "../../src/lib/settings.ts";
import { createSqliteData } from "../../src/lib/db.ts";
import { importIntoAccount } from "../../src/lib/server/importData.ts";
import { parseReceipt } from "../../src/lib/server/receiptInput.ts";
import { receiptId } from "../../src/lib/receipt.ts";

test("only known keys with the right type are kept", () => {
  assert.deepEqual(
    validateSettings({
      starred: ["a", "b"],
      bigPurchaseThreshold: 50000,
      autoStar: true,
      currency: "EUR",
      lang: "hu",
      unknown: "x",
      autoStarExpiring: "yes",
      starredReceipts: [1, 2],
    }),
    { starred: ["a", "b"], bigPurchaseThreshold: 50000, autoStar: true, currency: "EUR", lang: "hu" },
  );
  assert.deepEqual(validateSettings(null), {});
  assert.deepEqual(validateSettings([1, 2]), {});
  assert.deepEqual(validateSettings({ lang: "de", currency: "XYZ", collectibleMinFt: Number.NaN }), {});
  assert.equal(MAX_SETTINGS_BYTES, 64 * 1024);
});

test("merging fills missing keys and never overwrites the account", () => {
  assert.deepEqual(mergeSettings({ currency: "HUF" }, { currency: "EUR", lang: "en" }), { currency: "HUF", lang: "en" });
});

const raw = (store: string, total: number) => ({
  store,
  date: "2026-11-01",
  currency: "HUF",
  total,
  lines: [{ rawName: "KENYER", productName: "Bread", quantity: 1, unitPrice: total, lineTotal: total, category: "bakery", guaranteeEnds: null }],
  linesSum: total,
  sumMatches: true,
  source: "mock",
});

test("importing skips receipts already in the account and bad ones", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "afterbuy-imp-"));
  const db = createSqliteData(path.join(dir, "r.db"));
  try {
    const a = raw("Spar", 500);
    await db.saveReceipt("u", receiptId(a), a as never, null);
    await db.saveSettings("u", { currency: "HUF" });
    const res = await importIntoAccount(
      db,
      "u",
      {
        receipts: [{ ...a, id: "whatever", savedAt: "x" }, raw("Lidl", 700), { store: 1 }, "nope"],
        settings: { currency: "EUR", lang: "en", junk: 1 },
      },
      parseReceipt,
    );
    assert.deepEqual(res, { added: 1, skipped: 1, invalid: 2 });
    const list = await db.listReceipts("u");
    assert.equal(list.length, 2);
    assert.ok(list.every((r) => !("savedAt" in JSON.parse(JSON.stringify(r)) && r.savedAt === "x")));
    assert.deepEqual(await db.getSettings("u"), { currency: "HUF", lang: "en" });
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the item view and its screen-size switch are account settings", () => {
  assert.deepEqual(validateSettings({ itemView: "detailed", itemViewAuto: false }), { itemView: "detailed", itemViewAuto: false });
  assert.deepEqual(validateSettings({ itemView: "wide", itemViewAuto: "yes" }), {});
});
