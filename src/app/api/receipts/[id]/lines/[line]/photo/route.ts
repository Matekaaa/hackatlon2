import { deleteItemPhoto, getItemPhoto, getReceipt, saveItemPhoto } from "@/lib/db";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";

// F7: the product photo of one receipt line. [line] is the line's stable key
// (lineKey in src/lib/receipt.ts) as base64url, because printed names often
// hold "%" or "/" (see photoUrl). Images only; the browser
// shrinks them first (shrinkImage).

type Ctx = RouteContext<"/api/receipts/[id]/lines/[line]/photo">;

const ids = async ({ params }: Ctx) => {
  const { id, line } = await params;
  return { id: decodeURIComponent(id), line: Buffer.from(line, "base64url").toString("utf8") };
};

export async function GET(_request: Request, ctx: Ctx) {
  const { id, line } = await ids(ctx);
  const photo = getItemPhoto(id, line);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(photo.data), {
    headers: { "Content-Type": photo.type, "Cache-Control": "private, max-age=3600" },
  });
}

// The body is the image itself (Content-Type image/*).
export async function PUT(request: Request, ctx: Ctx) {
  const { id, line } = await ids(ctx);
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!type.startsWith("image/")) {
    return Response.json({ error: "Only images can be saved." }, { status: 415 });
  }
  const data = Buffer.from(await request.arrayBuffer());
  if (data.length === 0) return Response.json({ error: "Empty file." }, { status: 400 });
  if (data.length > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "The photo is too large." }, { status: 413 });
  }
  if (!getReceipt(id)) return Response.json({ error: "Receipt not found." }, { status: 404 });
  const savedAt = saveItemPhoto(id, line, { data, type });
  return Response.json({ savedAt });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id, line } = await ids(ctx);
  deleteItemPhoto(id, line);
  return new Response(null, { status: 204 });
}
