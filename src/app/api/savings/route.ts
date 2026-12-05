import { dataInfo, ensureProducts } from "@/lib/match/products";
import type { ParsedReceipt } from "@/lib/receipt";
import { buildReport, priceCheckOf } from "@/lib/savings/report";
import { tablePrices } from "@/lib/savings/prices";
import { requireUser } from "@/lib/server/auth";

// POST a matched receipt (as /api/match returns it), either bare or as
// { receipt, chains? }. `chains` limits the comparison to those chains
// (the hook for the store filter, F14). Returns { savings, priceCheck }.
// No AI: prices and savings come from the Árfigyelő table and the receipt.
// 503 with code "no_data" when the table is not loaded.
export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  let r: ParsedReceipt;
  let chains: string[] | undefined;
  try {
    const body = (await request.json()) as { receipt?: ParsedReceipt; chains?: string[] } & ParsedReceipt;
    r = body.receipt ?? body;
    chains = Array.isArray(body.chains) ? body.chains.filter((c) => typeof c === "string") : undefined;
    if (!r || typeof r.store !== "string" || !Array.isArray(r.lines)) throw new Error();
  } catch {
    return Response.json({ code: "bad_receipt", error: "Missing or invalid receipt." }, { status: 400 });
  }
  await ensureProducts();
  const t0 = Date.now();
  const prices = tablePrices();
  const info = dataInfo();
  if (!prices || !info) {
    return Response.json(
      { code: "no_data", error: "The Árfigyelő table is not loaded. Run npm run data:arfigyelo." },
      { status: 503 },
    );
  }
  const savings = buildReport(r, prices, { chains, dataDate: info.fileDate, web: r.webPrices });
  console.log(`[savings] best ${savings.best?.chain ?? "none"}, ${Date.now() - t0} ms`);
  return Response.json({ savings, priceCheck: priceCheckOf(savings) });
}
