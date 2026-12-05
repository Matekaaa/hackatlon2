import type { RecallInfo } from "./recalls/types";

// What GET /api/status answers: which real services this deployment has.
export type AppStatus = {
  geminiKeys: number; // how many Gemini API keys are set (0 = AI off)
  gmail: boolean; // GOOGLE_CLIENT_ID set: Gmail import can sign in
  webPrices: boolean; // FIRECRAWL_API_KEY set: webshop price search on
  arfigyelo: { fileDate: string | null; rows: number } | null; // null = table missing
  recalls: RecallInfo; // live / cache / snapshot
  tmpStorage: boolean; // receipt database in Vercel's /tmp (wiped on redeploy)
};
