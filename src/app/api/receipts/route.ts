import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireUser } from "@/lib/server/auth";
import { getData } from "@/lib/server/data";
import { parseReceipt } from "@/lib/server/receiptInput";
import { receiptId } from "@/lib/receipt";
import { getSample } from "@/lib/samples";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at ~4.5 MB

// The signed-in user's receipts, newest purchase first (without files).
export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  return Response.json(await (await getData()).listReceipts(user.id));
}

// "Add receipt" on the review screen: the reviewed receipt (JSON, in the
// "receipt" field) plus its original "file", or "sample=<id>" for a sample.
export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const form = await request.formData();
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(form.get("receipt")));
  } catch {}
  const r = parseReceipt(parsed);
  if (!r) return Response.json({ error: "Missing or invalid receipt." }, { status: 400 });

  let file: { data: Buffer; type: string } | null = null;
  const upload = form.get("file");
  // A sample's image comes from public/ (only known sample ids; "1" is the
  // first sample, from older links).
  const sampleId = String(form.get("sample") ?? "");
  const sample = getSample(sampleId === "1" ? "tesco" : sampleId);
  if (sample) {
    file = {
      data: await readFile(path.join(process.cwd(), "public", sample.image)),
      type: "image/png",
    };
  } else if (upload instanceof File && upload.size <= MAX_BYTES) {
    file = { data: Buffer.from(await upload.arrayBuffer()), type: upload.type };
  }

  const id = receiptId(r);
  try {
    await (await getData()).saveReceipt(user.id, id, r, file);
  } catch (err) {
    console.error("Saving the receipt failed:", err instanceof Error ? err.message : "unknown error");
    return Response.json({ id, saved: false }, { status: 500 });
  }
  return Response.json({ id, saved: true, fileType: file?.type ?? null });
}

// "Delete all receipts" in Settings: only the caller's receipts, files and photos.
export async function DELETE() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  await (await getData()).deleteAllReceipts(user.id);
  return new Response(null, { status: 204 });
}
