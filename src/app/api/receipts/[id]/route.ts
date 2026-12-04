import { getReceipt } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/receipts/[id]">,
) {
  const { id } = await params;
  const receipt = getReceipt(decodeURIComponent(id));
  return receipt
    ? Response.json(receipt)
    : Response.json({ error: "Not found" }, { status: 404 });
}
