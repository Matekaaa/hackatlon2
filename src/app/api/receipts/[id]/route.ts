import { requireUser } from "@/lib/server/auth";
import { getData } from "@/lib/server/data";
import { parseReceipt } from "@/lib/server/receiptInput";

type Ctx = RouteContext<"/api/receipts/[id]">;
const idOf = async ({ params }: Ctx) => decodeURIComponent((await params).id);

// Another user's receipt is "not found": its existence is never confirmed.
export async function GET(_request: Request, ctx: Ctx) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const receipt = await (await getData()).getReceipt(user.id, await idOf(ctx));
  return receipt
    ? Response.json(receipt)
    : Response.json({ error: "Not found" }, { status: 404 });
}

// After an edit: the receipt's new data (the file is kept). A receipt the
// server does not have yet (its first save failed) is stored without a file,
// so edits are never lost.
export async function PATCH(request: Request, ctx: Ctx) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const r = parseReceipt(await request.json().catch(() => null));
  if (!r) return Response.json({ error: "Invalid receipt" }, { status: 400 });
  const id = await idOf(ctx);
  const data = await getData();
  if (!(await data.updateReceiptData(user.id, id, r))) await data.saveReceipt(user.id, id, r, null);
  return new Response(null, { status: 204 });
}

// After the user deletes a receipt or its last item.
export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  await (await getData()).deleteReceipt(user.id, await idOf(ctx));
  return new Response(null, { status: 204 });
}
