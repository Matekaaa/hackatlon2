import { connection } from "next/server";
import { geminiKeys } from "@/lib/geminiKey";
import { dataInfo, ensureProducts } from "@/lib/match/products";
import { getAlerts } from "@/lib/recalls/source";
import type { AppStatus } from "@/lib/status";

// GET: what is switched on in this deployment, for the "Real vs mock" page.
// Only yes/no answers, counts and dates: never a key or a client id.
export async function GET() {
  await connection(); // per request, never baked in at build time
  await ensureProducts();
  let arfigyelo: AppStatus["arfigyelo"] = null;
  try {
    const d = dataInfo();
    if (d) arfigyelo = { fileDate: d.fileDate, rows: d.rows };
  } catch {
    arfigyelo = null;
  }
  const { info } = await getAlerts();
  const status: AppStatus = {
    geminiKeys: geminiKeys().length,
    gmail: Boolean((process.env.GOOGLE_CLIENT_ID ?? "").trim()),
    webPrices: Boolean(process.env.FIRECRAWL_API_KEY),
    arfigyelo,
    recalls: info,
    tmpStorage: Boolean(process.env.VERCEL) && !process.env.RECEIPTS_DB_PATH,
  };
  return Response.json(status);
}
