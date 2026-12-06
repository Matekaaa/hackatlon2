import { test } from "node:test";
import assert from "node:assert/strict";
import { readIsStage, stageAlways, stageBackupOn } from "../../src/lib/stageBackup.ts";

test("header matcher: exact total and date, loose store", () => {
  assert.equal(readIsStage({ store: "TESCO-GLOBAL ZRT.", date: "2026-12-06", total: 2372 }), true);
  assert.equal(readIsStage({ store: "Tesco", date: "2026-12-06", total: 2372 }), true);
  assert.equal(readIsStage({ store: "Tésco Rumbach", date: "2026-12-06", total: 2372 }), true);
  assert.equal(readIsStage({ store: "Tesco", date: "2026-12-06", total: 2373 }), false);
  assert.equal(readIsStage({ store: "Tesco", date: "2026-12-05", total: 2372 }), false);
  assert.equal(readIsStage({ store: "Spar", date: "2026-12-06", total: 2372 }), false);
  assert.equal(readIsStage(null), false);
});

test("STAGE_RECEIPT=off switches the backup off", () => {
  assert.equal(stageBackupOn(), true);
  process.env.STAGE_RECEIPT = "off";
  assert.equal(stageBackupOn(), false);
  delete process.env.STAGE_RECEIPT;
});

test("STAGE_RECEIPT_ALWAYS is off unless set to on", () => {
  assert.equal(stageAlways(), false);
  process.env.STAGE_RECEIPT_ALWAYS = "on";
  assert.equal(stageAlways(), true);
  process.env.STAGE_RECEIPT_ALWAYS = "off";
  assert.equal(stageAlways(), false);
  delete process.env.STAGE_RECEIPT_ALWAYS;
});
