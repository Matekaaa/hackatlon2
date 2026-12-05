import { MATCH_THRESHOLD } from "@/lib/match/types";
import type { ParsedReceipt } from "@/lib/receipt";
import { backendFromEnv, lookupWebPrices, MAX_LINES } from "@/lib/web/lookup";
import { requireUser } from "@/lib/server/auth";

// POST a matched receipt. Looks up web prices (retailer webshops, through
// Firecrawl search) for the grocery lines that have no usable Árfigyelő match.
// Demo use only: at most 8 lines, cached for 24 hours, requests paced.
// Returns { enabled, prices }; enabled is false without FIRECRAWL_API_KEY.
export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  let r: ParsedReceipt;
  try {
    r = (await request.json()) as ParsedReceipt;
    if (!r || !Array.isArray(r.lines)) throw new Error();
  } catch {
    return Response.json({ code: "bad_receipt", error: "Missing or invalid receipt." }, { status: 400 });
  }
  const backend = backendFromEnv();
  if (!backend) return Response.json({ enabled: false, prices: [] });
  const lines = r.lines
    .map((l, index) => ({ l, index }))
    .filter(({ l }) => {
      const m = l.match;
      if (!m || l.lineTotal <= 0) return false;
      const sure = !!m.ean && (m.confirmed === true || m.confidence >= MATCH_THRESHOLD);
      const cat = !!m.categoryId && (m.categoryConfidence ?? 0) >= 0.7;
      return !sure && !cat;
    })
    .slice(0, MAX_LINES)
    .map(({ l, index }) => ({
      index,
      rawName: l.rawName,
      query: l.productNameHu || l.productName || l.rawName,
      name: l.productNameHu || l.productName || l.rawName,
    }));
  if (lines.length === 0) return Response.json({ enabled: true, prices: [] });
  const t0 = Date.now();
  try {
    const prices = await lookupWebPrices(lines, backend);
    console.log(`[web] ${lines.length} lines, ${prices.length} prices, ${Date.now() - t0} ms`);
    return Response.json({ enabled: true, prices });
  } catch (err) {
    console.error("Web price lookup failed", err);
    return Response.json({ enabled: true, prices: [] });
  }
}
