import { requireUser } from "@/lib/server/auth";
import { getData } from "@/lib/server/data";

// A receipt icon, for the twin card's thumbnail (?thumb=1) when the receipt
// is a PDF or has no saved file (e.g. kept only in the browser).
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#f5f5f7"/><path d="M22 14h20v36l-3.3-2.2-3.4 2.2-3.3-2.2-3.3 2.2-3.4-2.2L22 50z M27 24h10M27 30h10M27 36h6" fill="none" stroke="#86868b" stroke-width="2" stroke-linejoin="round"/></svg>`;

// The original photo or PDF of one of the signed-in user's receipts.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/receipts/[id]/file">,
) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id } = await params;
  const file = await (await getData()).getReceiptFile(user.id, decodeURIComponent(id));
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
