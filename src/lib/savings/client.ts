// Browser side of F5: ask /api/savings for a receipt's report.
import type { ParsedReceipt } from "../receipt";
import type { PriceCheck, SavingsReport } from "./types";

export type SavingsResult = { savings: SavingsReport; priceCheck: PriceCheck | null };

// "no_data": the Árfigyelő table is not loaded; null: the request failed.
export async function fetchSavings(r: ParsedReceipt): Promise<SavingsResult | "no_data" | null> {
  try {
    const res = await fetch("/api/savings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ receipt: r }),
    });
    const json = await res.json();
    if (res.status === 503 && json.code === "no_data") return "no_data";
    return res.ok ? (json as SavingsResult) : null;
  } catch {
    return null;
  }
}

// Does the stored report still describe this receipt (same lines, matched)?
// Reports saved before the one-retailer rewrite have no `best`: recompute.
export const savingsFresh = (r: ParsedReceipt) =>
  !!r.savings &&
  "best" in r.savings &&
  r.savings.lineCount === r.lines.length &&
  (r.webPrices?.length ?? 0) === (r.savings.webCount ?? 0) &&
  r.savings.lines.every((x) => r.lines[x.index]?.rawName === x.rawName);

// F5b: ask the server for web prices of the lines Árfigyelő could not match.
// null: failed. `enabled` false: no web backend is set up on the server.
export async function fetchWebPrices(
  r: ParsedReceipt,
): Promise<{ enabled: boolean; prices: NonNullable<ParsedReceipt["webPrices"]> } | null> {
  try {
    const res = await fetch("/api/web-prices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(r),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
