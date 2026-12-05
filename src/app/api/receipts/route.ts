import { readFile } from "node:fs/promises";
import path from "node:path";
import { deleteAllReceipts, listReceipts, saveReceipt } from "@/lib/db";
import { receiptId, type ParsedReceipt } from "@/lib/receipt";
import { getSample } from "@/lib/samples";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at ~4.5 MB

// Every receipt in the database, newest purchase first (without files).
export function GET() {
  return Response.json(listReceipts());
}

// "Add receipt" on the review screen: the reviewed receipt (JSON, in the
// "receipt" field) plus its original "file", or "sample=<id>" for a sample.
export async function POST(request: Request) {
  const form = await request.formData();
  let r: ParsedReceipt;
  try {
    r = JSON.parse(String(form.get("receipt"))) as ParsedReceipt;
    if (!r || typeof r.store !== "string" || !Array.isArray(r.lines)) {
      throw new Error("bad receipt");
    }
  } catch {
    return Response.json({ error: "Missing or invalid receipt." }, { status: 400 });
  }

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
    saveReceipt(id, r, file);
  } catch (err) {
    // A failed save (e.g. a read-only disk) is logged; the browser copy stays.
    console.error("Saving the receipt to the database failed", err);
    return Response.json({ id, saved: false }, { status: 500 });
  }
  return Response.json({ id, saved: true });
}

// "Delete all receipts" in Settings.
export function DELETE() {
  deleteAllReceipts();
  return new Response(null, { status: 204 });
}
