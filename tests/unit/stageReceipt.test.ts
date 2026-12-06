import { test } from "node:test";
import assert from "node:assert/strict";
import { isStageReceipt, stageEnabled, stageRaw } from "../../src/lib/stageReceipt.ts";
import { finishReceipt } from "../../src/lib/receipt.ts";

test("the stage sample adds up to the printed total", () => {
  const r = finishReceipt(stageRaw()!, "gemini");
  assert.equal(r.total, 2372);
  assert.equal(r.sumMatches, true);
  assert.equal(r.lines.length, 5);
});

test("header matcher: exact total and date, loose store", () => {
  assert.equal(isStageReceipt({ store: "TESCO-GLOBAL ZRT.", date: "2026-12-06", total: 2372 }), true);
  assert.equal(isStageReceipt({ store: "Tesco", date: "2026-12-06", total: 2372 }), true);
  assert.equal(isStageReceipt({ store: "Tésco Rumbach", date: "2026-12-06", total: 2372 }), true);
  assert.equal(isStageReceipt({ store: "Tesco", date: "2026-12-06", total: 2373 }), false);
  assert.equal(isStageReceipt({ store: "Tesco", date: "2026-12-05", total: 2372 }), false);
  assert.equal(isStageReceipt({ store: "Spar", date: "2026-12-06", total: 2372 }), false);
  assert.equal(isStageReceipt(null), false);
});

test("STAGE_RECEIPT=off switches it off", () => {
  assert.equal(stageEnabled(), true);
  process.env.STAGE_RECEIPT = "off";
  assert.equal(stageEnabled(), false);
  delete process.env.STAGE_RECEIPT;
});
