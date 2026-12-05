import { requireUser } from "@/lib/server/auth";
import { getData } from "@/lib/server/data";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";

// F7: the product photo of one receipt line. [line] is the line's stable key
// (lineKey in src/lib/receipt.ts) as base64url, because printed names often
// hold "%" or "/" (see photoUrl). Images only; the browser
// shrinks them first (shrinkImage). Only the signed-in user's own receipts.

type Ctx = RouteContext<"/api/receipts/[id]/lines/[line]/photo">;

const ids = async ({ params }: Ctx) => {
  const { id, line } = await params;
  return { id: decodeURIComponent(id), line: Buffer.from(line, "base64url").toString("utf8") };
};

export async function GET(_request: Request, ctx: Ctx) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id, line } = await ids(ctx);
  const photo = await (await getData()).getItemPhoto(user.id, id, line);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(photo.data), {
    headers: { "Content-Type": photo.type, "Cache-Control": "private, max-age=3600" },
  });
}

// The body is the image itself (Content-Type image/*).
export async function PUT(request: Request, ctx: Ctx) {
  const user = await requireUser();
  if (user instanceof Response) return user;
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
  const savedAt = await (await getData()).saveItemPhoto(user.id, id, line, { data, type });
  if (!savedAt) return Response.json({ error: "Receipt not found." }, { status: 404 });
  return Response.json({ savedAt });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id, line } = await ids(ctx);
  await (await getData()).deleteItemPhoto(user.id, id, line);
  return new Response(null, { status: 204 });
}
