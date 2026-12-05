import { defineConfig } from "@playwright/test";

// End-to-end checks. Run: npm run test:e2e
// First time on a machine: npx playwright install chromium
// The server runs without GEMINI_API_KEY, so the sample receipt uses its
// stored (mock) answer, and with its own throwaway database.
const PORT = 3210;

export default defineConfig({
  testDir: "tests",
  testIgnore: ["unit/**"],
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  webServer: {
    command: `npm run -s data:arfigyelo -- tests/fixtures/arfigyelo-e2e.xlsx --date 2026-12-01 && npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      GEMINI_API_KEY: "",
      // Gmail import (idea #17): Google sign-in and Gmail are faked in tests/gmail.spec.ts.
      GOOGLE_CLIENT_ID: "e2e-client.apps.googleusercontent.com",
      RECEIPTS_DB_PATH: "data/e2e-receipts.db",
      // A slice of the real Árfigyelő file of 2026-12-05 (tests/fixtures/arfigyelo-e2e.xlsx),
      // loaded before the server starts, so matching runs without the real file.
      ARFIGYELO_DB_PATH: "data/e2e-arfigyelo.db",
      // Product recalls: no download in tests, only the built-in alert (src/lib/recalls/snapshot.ts).
      RECALLS_OFFLINE: "1",
      RECALLS_CACHE_PATH: "data/e2e-recalls.json",
      // Accounts without Supabase: the cookie afterbuy-test-user picks the user
      // (tests/accounts.spec.ts); with no cookie every other spec is the local user.
      AFTERBUY_TEST_AUTH: "1",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    },
  },
});
