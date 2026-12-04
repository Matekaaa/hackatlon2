import { connection } from "next/server";
import { FALLBACK_RATES, type Rates } from "@/lib/currency";

// Exchange rates from Frankfurter (central-bank reference rates, no API key).
const URL = "https://api.frankfurter.dev/v1/latest?base=HUF&symbols=EUR,USD";
const TTL_MS = 60 * 60 * 1000;
let cache: { rates: Rates; at: number } | null = null;

export async function GET() {
  await connection(); // always run per request, never baked in at build time
  if (cache && Date.now() - cache.at < TTL_MS) return Response.json(cache.rates);
  try {
    const res = await fetch(URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      date: string;
      rates: { EUR: number; USD: number };
    };
    const rates: Rates = {
      perHuf: { HUF: 1, EUR: json.rates.EUR, USD: json.rates.USD },
      date: json.date,
      source: "live",
    };
    cache = { rates, at: Date.now() };
    return Response.json(rates);
  } catch (err) {
    console.error("Exchange rate fetch failed", err);
    return Response.json(FALLBACK_RATES);
  }
}
