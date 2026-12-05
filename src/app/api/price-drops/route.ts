import { dataInfo, ensureProducts } from "@/lib/match/products";
import { findDrops } from "@/lib/priceDrops/drops";
import type { DropItem, DropResult } from "@/lib/priceDrops/types";
import { tablePrices } from "@/lib/savings/prices";
import { requireUser } from "@/lib/server/auth";

// Price drop watcher: POST { items: DropItem[] } (recent receipt lines) and
// get back the ones whose same-chain Árfigyelő price is now below what was
// paid. No AI. Works without the table too: then only sample receipts'
// built-in demo prices can give a hit, and dataDate is null.
export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  let items: DropItem[];
  try {
    const body = (await req.json()) as { items?: unknown };
    if (!Array.isArray(body.items)) throw new Error("items missing");
    items = body.items
      .slice(0, 2000)
      .filter(
        (i): i is DropItem =>
          typeof i?.key === "string" &&
          typeof i?.chain === "string" &&
          typeof i?.rawName === "string" &&
          typeof i?.paidEach === "number" &&
          typeof i?.quantity === "number",
      )
      .map((i) => ({ ...i, ean: typeof i.ean === "string" ? i.ean : null, sample: i.sample === true }));
  } catch {
    return Response.json({ error: "Send { items: [...] }" }, { status: 400 });
  }
  if (items.some((i) => i.ean)) await ensureProducts();
  const prices = tablePrices();
  const result: DropResult = {
    drops: findDrops(items, prices ? prices.rows : null),
    dataDate: prices ? (dataInfo()?.fileDate ?? null) : null,
  };
  return Response.json(result);
}
