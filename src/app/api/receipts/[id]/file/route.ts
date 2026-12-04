import { getReceiptFile } from "@/lib/db";

// The original photo or PDF of a saved receipt.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/receipts/[id]/file">,
) {
  const { id } = await params;
  const file = getReceiptFile(decodeURIComponent(id));
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.data), {
    headers: {
      "Content-Type": file.type,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
