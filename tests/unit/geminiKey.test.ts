// Several Gemini keys: fall back to the next one when a key runs out of quota.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { cooldownMs, geminiClient, geminiKeys, resetGeminiKeys, type GenAI } from "../../src/lib/geminiKey.ts";

beforeEach(resetGeminiKeys);

const quota = (s = "") => new Error(`got status: 429 RESOURCE_EXHAUSTED ${s}`);

// A fake client per key: "ok" keys answer with their name, others throw.
function fakes(behaviour: Record<string, () => Error | null>) {
  const calls: string[] = [];
  const make = (k: string): GenAI => ({
    models: {
      async generateContent() {
        calls.push(k);
        const err = behaviour[k]();
        if (err) throw err;
        return { text: k };
      },
    },
  });
  return { calls, make };
}

test("reads GEMINI_API_KEYS in any separator, cleans quotes, adds GEMINI_API_KEY, drops duplicates", () => {
  assert.deepEqual(
    geminiKeys({ GEMINI_API_KEYS: ' "a1", b2;\n c3 \n', GEMINI_API_KEY: "'d4' " }),
    ["a1", "b2", "c3", "d4"],
  );
  assert.deepEqual(geminiKeys({ GEMINI_API_KEYS: "a1,b2", GEMINI_API_KEY: "a1" }), ["a1", "b2"]);
  assert.deepEqual(geminiKeys({ GEMINI_API_KEY: " x \n" }), ["x"]);
  assert.deepEqual(geminiKeys({}), []);
});

test("no keys: no client", () => {
  assert.equal(geminiClient([]), null);
});

test("a key out of quota is skipped, and stays skipped on the next call", async () => {
  const { calls, make } = fakes({ a: () => quota("PerDay"), b: () => null });
  let t = 0;
  const ai = geminiClient(["a", "b"], make, () => t)!;
  assert.equal((await ai.models.generateContent({})).text, "b");
  assert.equal((await ai.models.generateContent({})).text, "b");
  assert.deepEqual(calls, ["a", "b", "b"]);
  t = 61 * 60_000; // an hour later "a" gets another try
  await ai.models.generateContent({});
  assert.deepEqual(calls, ["a", "b", "b", "a", "b"]);
});

test("every key out: the quota error reaches the caller", async () => {
  const { calls, make } = fakes({ a: () => quota(), b: () => quota() });
  const ai = geminiClient(["a", "b"], make, () => 0)!;
  await assert.rejects(ai.models.generateContent({}), /RESOURCE_EXHAUSTED/);
  // Next call only retries the key that recovers first, not all of them.
  await assert.rejects(ai.models.generateContent({}), /RESOURCE_EXHAUSTED/);
  assert.deepEqual(calls, ["a", "b", "a"]);
});

test("other errors are not retried with another key", async () => {
  const { calls, make } = fakes({ a: () => new Error("400 bad image"), b: () => null });
  const ai = geminiClient(["a", "b"], make, () => 0)!;
  await assert.rejects(ai.models.generateContent({}), /bad image/);
  assert.deepEqual(calls, ["a"]);
});

test("cooldown follows the limit kind and the API's retryDelay", () => {
  assert.equal(cooldownMs(quota("GenerateRequestsPerMinutePerProjectPerModel")), 60_000);
  assert.equal(cooldownMs(quota("GenerateRequestsPerDayPerProjectPerModel")), 3_600_000);
  assert.equal(cooldownMs(quota('PerMinute "retryDelay":"95s"')), 95_000);
  assert.equal(cooldownMs(quota()), 600_000);
});
