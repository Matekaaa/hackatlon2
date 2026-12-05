import { getReceiptFile } from "@/lib/db";

// A receipt icon, for the twin card's thumbnail (?thumb=1) when the receipt
// is a PDF or has no saved file (e.g. kept only in the browser).
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#f5f5f4"/><text x="32" y="42" font-size="30" text-anchor="middle">🧾</text></svg>`;

// The original photo or PDF of a saved receipt.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/receipts/[id]/file">,
) {
  const { id } = await params;
  const file = getReceiptFile(decodeURIComponent(id));
  const thumb = new URL(request.url).searchParams.has("thumb");
  if (thumb && !file?.type.startsWith("image/")) {
    return new Response(ICON, {
      headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" },
    });
  }
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.data), {
    headers: {
      "Content-Type": file.type,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
