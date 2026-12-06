// A line printed twice is matched once, so the two copies always agree.
// Runs on the small e2e table (tests/fixtures/arfigyelo-e2e.xlsx).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildTable } from "../../src/lib/match/load.ts";
import { matchLines } from "../../src/lib/match/match.ts";

test("repeated lines get one match from one AI question", async () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "arf-")), "arfigyelo.db");
  await buildTable(path.join("tests", "fixtures", "arfigyelo-e2e.xlsx"), file, { date: "2026-12-01", source: "test" });
  process.env.ARFIGYELO_DB_PATH = file;
  const line = (rawName: string) => ({
    rawName, productName: "Milk", quantity: 1, unitPrice: 400, lineTotal: 400, category: "groceries",
  });
  const asked: string[] = [];
  let n = 0;
  const client = {
    models: {
      async generateContent(req: unknown) {
        const body = JSON.stringify(req);
        const lines = [...body.matchAll(/\\"line\\":(\d+)/g)].map((m) => Number(m[1]));
        asked.push(...lines.map(String));
        // Would answer each copy differently if it were asked twice.
        return { text: JSON.stringify({ matches: lines.map((l) => ({ line: l, ean: "none", confidence: n++ ? 0.2 : 0.4 })) }) };
      },
    },
  };
  const res = await matchLines({ store: "Tesco", lines: [line("TS TEJ 2,8% 1L"), line("ts tej 2,8% 1l")] }, { client, model: "m" });
  assert.ok(res);
  assert.deepEqual(res.matches[1], res.matches[0]);
  assert.notEqual(res.matches[1], res.matches[0]); // its own copy
  assert.equal(asked.length, 1);
});
