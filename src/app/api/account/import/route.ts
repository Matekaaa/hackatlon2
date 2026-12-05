import { requireUser } from "@/lib/server/auth";
import { getData } from "@/lib/server/data";
import { parseReceipt } from "@/lib/server/receiptInput";
import { importIntoAccount } from "@/lib/server/importData";

const MAX_BYTES = 4 * 1024 * 1024;

// Move a browser's receipts and settings from before sign-in into the
// account. Receipts the account already has are skipped (server data is never
// overwritten by older browser data); settings fill only missing keys. No
// files: the old server copy was shared, so files are never claimed by id.
export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (user.isDemo) return Response.json({ error: "Not for the demo account." }, { status: 403 });
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BYTES) return Response.json({ error: "Too large." }, { status: 413 });
  let body: { receipts?: unknown; settings?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Invalid body." }, { status: 400 });
  }
  const res = await importIntoAccount(await getData(), user.id, body, parseReceipt);
  return Response.json(res);
}
