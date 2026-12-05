// Accounts: which sign-in mode the server runs in, the test-mode user, and
// the safe redirect after sign-in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LOCAL_USER, authMode, testUser } from "../../src/lib/server/authMode.ts";
import { safeNext } from "../../src/lib/safeNext.ts";

const keys = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x" };

test("no keys is local mode, both keys is Supabase", () => {
  assert.equal(authMode({}), "local");
  assert.equal(authMode({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" }), "local");
  assert.equal(authMode(keys), "supabase");
});

test("test mode only without Supabase keys and never on Vercel", () => {
  assert.equal(authMode({ AFTERBUY_TEST_AUTH: "1" }), "test");
  assert.throws(() => authMode({ AFTERBUY_TEST_AUTH: "1", ...keys }));
  assert.throws(() => authMode({ AFTERBUY_TEST_AUTH: "1", VERCEL: "1" }));
  assert.equal(authMode({ AFTERBUY_TEST_AUTH: "0", ...keys }), "supabase");
});

test("test-mode cookie picks the user", () => {
  assert.deepEqual(testUser(undefined), LOCAL_USER);
  assert.deepEqual(testUser(""), LOCAL_USER);
  assert.equal(testUser("signed-out"), null);
  assert.deepEqual(testUser("alice"), { id: "test:alice", email: "alice@test.invalid", isDemo: false });
  assert.equal(testUser("a/b"), null);
  assert.equal(testUser("x".repeat(41)), null);
});

test("safeNext keeps same-site paths only", () => {
  assert.equal(safeNext("/library?f=a#x"), "/library?f=a#x");
  assert.equal(safeNext(null), "/");
  assert.equal(safeNext("https://evil.example/"), "/");
  assert.equal(safeNext("//evil.example/"), "/");
  assert.equal(safeNext("/\\evil.example"), "/");
  assert.equal(safeNext("/a\\b"), "/");
  assert.equal(safeNext("/a\nb"), "/");
  assert.equal(safeNext("javascript:alert(1)"), "/");
  assert.equal(safeNext("", "/settings"), "/settings");
});
