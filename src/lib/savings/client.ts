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
export const savingsFresh = (r: ParsedReceipt) =>
  !!r.savings &&
  r.savings.lineCount === r.lines.length &&
  r.savings.lines.every((x) => r.lines[x.index]?.rawName === x.rawName);
