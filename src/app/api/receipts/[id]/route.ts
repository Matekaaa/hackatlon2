import { deleteReceipt, getReceipt, updateReceiptData } from "@/lib/db";
import type { ParsedReceipt } from "@/lib/receipt";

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

// After the user deletes an item: the receipt's new data (file is kept).
export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/receipts/[id]">,
) {
  const { id } = await params;
  const r = (await request.json()) as ParsedReceipt;
  if (!r || !Array.isArray(r.lines)) {
    return Response.json({ error: "Invalid receipt" }, { status: 400 });
  }
  updateReceiptData(decodeURIComponent(id), r);
  return new Response(null, { status: 204 });
}

// After the user deletes the last item of a receipt.
export async function DELETE(
  _request: Request,
  { params }: RouteContext<"/api/receipts/[id]">,
) {
  const { id } = await params;
  deleteReceipt(decodeURIComponent(id));
  return new Response(null, { status: 204 });
}
