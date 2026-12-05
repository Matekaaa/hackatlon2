import { test } from "node:test";
import assert from "node:assert/strict";
import { huDaySuffix } from "../../src/lib/format.ts";

// Idea #14: "feltöltötted 2026. december 5-én" picks the right ending.
test("Hungarian day endings", () => {
  const got = [1, 2, 3, 4, 5, 6, 10, 20, 21, 30, 31].map((d) => `${d}-${huDaySuffix(d)}`);
  assert.deepEqual(got, ["1-jén", "2-án", "3-án", "4-én", "5-én", "6-án", "10-én", "20-án", "21-én", "30-án", "31-én"]);
});
