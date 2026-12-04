import { defineConfig } from "@playwright/test";

// End-to-end checks. Run: npm run test:e2e
// First time on a machine: npx playwright install chromium
// The server runs without GEMINI_API_KEY, so the sample receipt uses its
// stored (mock) answer, and with its own throwaway database.
const PORT = 3210;

export default defineConfig({
  testDir: "tests",
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      GEMINI_API_KEY: "",
      RECEIPTS_DB_PATH: "data/e2e-receipts.db",
    },
  },
});
