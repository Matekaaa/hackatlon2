// Every API handler asks who the user is before it touches data or spends
// money (Gemini, Firecrawl). A new route fails here until it calls
// requireUser() or is added, on purpose, to the public list below.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const API = path.join(import.meta.dirname, "../../src/app/api");
// Public on purpose: exchange rates, the Gmail client id, and who is signed in.
const PUBLIC = new Set(["rates/route.ts", "gmail/route.ts", "session/route.ts"]);

function routes(dir: string, base = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? routes(path.join(dir, e.name), `${base}${e.name}/`) : e.name === "route.ts" ? [`${base}${e.name}`] : [],
  );
}

test("every non-public API handler calls requireUser first", () => {
  const all = routes(API);
  assert.ok(all.length > 10, "found the routes");
  for (const p of PUBLIC) assert.ok(all.includes(p), `${p} exists`);
  for (const r of all) {
    if (PUBLIC.has(r)) continue;
    const src = readFileSync(path.join(API, r), "utf8");
    const handlers = src.split(/export (?:async )?function (?=GET|POST|PUT|PATCH|DELETE)/).slice(1);
    assert.ok(handlers.length > 0, `${r} has handlers`);
    for (const h of handlers) {
      const name = h.slice(0, h.indexOf("("));
      // The first statement of the handler (after the parameter list).
      const open = /\)\s*(?::\s*Promise<[^>]*>\s*)?\{/.exec(h);
      assert.ok(open, `${r} ${name}: handler body found`);
      const body = h.slice(open.index + open[0].length).trimStart();
      assert.match(body, /^const \w+ = await requireUser\(\);/, `${r} ${name} must start with requireUser()`);
    }
    assert.ok(!/export const (GET|POST|PUT|PATCH|DELETE)\b/.test(src), `${r}: use function handlers so this test sees them`);
  }
});

test("public routes read no user data", () => {
  for (const r of PUBLIC) {
    const src = readFileSync(path.join(API, r), "utf8");
    assert.ok(!src.includes("getData"), `${r} must not read user data`);
  }
});
