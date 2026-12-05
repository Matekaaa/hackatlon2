import { connection } from "next/server";
import { findRecalls } from "@/lib/recalls/match";
import { getAlerts } from "@/lib/recalls/source";
import type { RecallItem, RecallResult } from "@/lib/recalls/types";
import { requireUser } from "@/lib/server/auth";

// Checks the posted products against EU Safety Gate recall alerts.
// Body: { items: RecallItem[] }. No AI: plain text and barcode rules.
export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  await connection();
  let items: RecallItem[];
  try {
    const body = (await req.json()) as { items?: unknown };
    if (!Array.isArray(body.items)) throw new Error("items missing");
    items = body.items
      .slice(0, 5000)
      .filter((i): i is RecallItem => typeof i?.key === "string" && Array.isArray(i?.names))
      .map((i) => ({
        key: i.key,
        names: i.names.filter((n): n is string => typeof n === "string").slice(0, 6),
        ean: typeof i.ean === "string" ? i.ean : null,
      }));
  } catch {
    return Response.json({ error: "Send { items: [...] }" }, { status: 400 });
  }
  const { alerts, info } = await getAlerts();
  const result: RecallResult = { hits: findRecalls(items, alerts), info };
  return Response.json(result);
}

// Which alerts the server has (for a quick look in the browser).
export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  await connection();
  const { info } = await getAlerts();
  return Response.json(info);
}
