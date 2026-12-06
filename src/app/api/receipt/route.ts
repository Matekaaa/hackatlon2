import { readFile } from "node:fs/promises";
import path from "node:path";
import { geminiClient, isQuotaError } from "@/lib/geminiKey";
import {
  finishReceipt,
  receiptJsonSchema,
  receiptPrompt,
  sampleReceipt,
  type ParsedReceipt,
  type RawReceipt,
} from "@/lib/receipt";
import { requireUser } from "@/lib/server/auth";
import { MATCH_MODEL, MATCH_THINKING, SCAN_MODEL, SCAN_THINKING } from "@/lib/geminiModels";
import { stageAlways, fileHashIsStage, headerSchema, readIsStage, stageBackupOn, stageDelay } from "@/lib/stageBackup";
import { stageResult } from "@/lib/samples";

// Scanning only reads the receipt. Nothing is saved until the user presses
// "Add receipt" on the review screen (POST /api/receipts).
const reply = (r: ParsedReceipt) => Response.json(r);

const samplePath = () => path.join(process.cwd(), "public", "sample-receipt.png");

const MODEL = SCAN_MODEL;
// Vercel refuses request bodies over ~4.5 MB before this route runs; the
// page shrinks photos first (src/lib/upload.ts), so this is a backstop.
const MAX_BYTES = 4 * 1024 * 1024;

const emailNote = `This is an order confirmation or e-receipt email, not a photo.
Read the ordered items as receipt lines; shipping and handling fees are lines too.
Use the order or invoice date, and the shop (not the delivery company) as store.`;

// Most files that make up one receipt (a long receipt photographed in parts).
const MAX_PARTS = 6;
const multiNote = (n: number) =>
  `The ${n} files above are consecutive parts of ONE receipt (for example a long receipt photographed in pieces, or the pages of one PDF). Return a single receipt: read the store, date and total from whichever part shows them, include every line once, and do not repeat lines that appear in the overlap of two parts.`;

// Gemini can take 10-30 s on a long receipt. Without Fluid compute Vercel's
// default limit is 10 s, which cuts the read off with a plain-text 504.
export const maxDuration = 60;

// POST multipart/form-data with either a "file" (image, PDF, or the text of
// an order email; repeat "file" for the parts of one receipt)
// or "sample=1" to read public/sample-receipt.png.
// Errors carry a `code` the page translates (see errors in src/lib/i18n.ts).
export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const startedAt = Date.now();
  const form = await request.formData();
  const useSample = form.get("sample") === "1";
  // Demo switch: with STAGE_RECEIPT_ALWAYS=on every scan (whatever the file)
  // returns the stored stage receipt after a short pause, without calling
  // Gemini. Unset or any other value: normal reading. The sample picker's
  // "sample=1" request is unaffected.
  if (stageAlways() && !useSample) {
    console.warn("[stage] STAGE_RECEIPT_ALWAYS is on: returning the stored stage receipt");
    await stageDelay(startedAt);
    return reply(stageResult());
  }
  const ai = geminiClient();

  let data: Buffer;
  let mimeType: string;
  // Extra pages of the same receipt (photos or PDFs), read together.
  const more: { data: Buffer; mimeType: string }[] = [];

  if (useSample) {
    // No key: return the known answer for the sample, marked as a mock.
    data = await readFile(samplePath());
    if (!ai) {
      return reply(finishReceipt(sampleReceipt, "mock"));
    }
    mimeType = "image/png";
  } else {
    const files = form.getAll("file").filter((f): f is File => f instanceof File);
    const file = files[0];
    if (!file) {
      return Response.json({ code: "no_file", error: "No file uploaded." }, { status: 400 });
    }
    if (files.length > MAX_PARTS || files.reduce((n, f) => n + f.size, 0) > MAX_BYTES) {
      return Response.json(
        { code: "too_large", error: "File is larger than 4 MB." },
        { status: 413 },
      );
    }
    const okType = (f: File) =>
      f.type.startsWith("image/") || f.type === "application/pdf" || f.type.startsWith("text/plain");
    const isText = file.type.startsWith("text/plain");
    if (!files.every(okType)) {
      return Response.json(
        { code: "bad_type", error: "Upload an image or a PDF." },
        { status: 415 },
      );
    }
    if (!ai) {
      console.warn("[receipt] GEMINI_API_KEY is not set: cannot read an uploaded receipt");
      return Response.json(
        { code: "no_key", error: "Receipt reading is not available right now." },
        { status: 500 },
      );
    }
    data = Buffer.from(await file.arrayBuffer());
    mimeType = isText ? "text/plain" : file.type;
    for (const f of files.slice(1)) {
      more.push({
        data: Buffer.from(await f.arrayBuffer()),
        mimeType: f.type.startsWith("text/plain") ? "text/plain" : f.type,
      });
    }
  }

  // An order email imported from Gmail (idea #17, src/lib/gmail.ts) arrives
  // as its text; photos and PDFs go in as inline files.
  const toPart = (d: Buffer, m: string) =>
    m === "text/plain"
      ? { text: `${emailNote}\n\n${d.toString("utf8")}` }
      : { inlineData: { data: d.toString("base64"), mimeType: m } };
  const inputs = [toPart(data, mimeType), ...more.map((x) => toPart(x.data, x.mimeType))];
  if (more.length > 0) inputs.push({ text: multiNote(inputs.length) });

  // Backup for the receipt photographed live on stage (src/lib/stageReceipt.ts).
  // One photo only. A quick header read runs beside the full read; if the full
  // read fails, or comes back as that receipt, the stored reading is returned.
  const stageOn = !useSample && more.length === 0 && mimeType.startsWith("image/") && stageBackupOn();
  const headerHit: Promise<boolean> = !stageOn
    ? Promise.resolve(false)
    : fileHashIsStage(data)
      ? Promise.resolve(true)
      : Promise.race([
          ai.models
            .generateContent({
              model: MATCH_MODEL,
              contents: [{ role: "user", parts: [toPart(data, mimeType), { text: "Read only the store name, the purchase date (YYYY-MM-DD) and the grand total paid on this receipt." }] }],
              config: { responseMimeType: "application/json", responseJsonSchema: headerSchema, temperature: 0, thinkingConfig: MATCH_THINKING },
            })
            .then((r) => readIsStage(JSON.parse(r.text ?? "")), () => false),
          new Promise<boolean>((res) => setTimeout(() => res(false), 6000)),
        ]).catch(() => false);
  const stageReply = async (why: string) => {
    console.warn(`[stage] using the stored reading: ${why}`);
    await stageDelay(startedAt);
    return reply(stageResult());
  };

  try {
    const liveRead = ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts: [
            ...inputs,
            { text: receiptPrompt },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: receiptJsonSchema,
        temperature: 0,
        thinkingConfig: SCAN_THINKING,
      },
    });
    // For the stage receipt a live read that hangs counts as failed after 30 s.
    const response = stageOn
      ? await Promise.race([liveRead, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("live read timed out")), 30_000))])
      : await liveRead;
    const raw = JSON.parse(response.text ?? "") as RawReceipt;
    if (stageOn && (readIsStage(raw) || (await headerHit))) return await stageReply("live read matched or header check hit");
    // A blurry, cropped or non-receipt photo comes back with nothing to read.
    if (!Array.isArray(raw.lines) || raw.lines.length === 0) {
      return Response.json(
        { code: "unreadable", detail: "", error: "No receipt lines could be read from this file." },
        { status: 422 },
      );
    }
    return reply(finishReceipt(raw, "gemini", MODEL));
  } catch (err) {
    console.error("Gemini receipt read failed", err);
    if (stageOn && (await headerHit)) return await stageReply("live read failed");
    const message = err instanceof Error ? err.message : String(err);
    // Gemini answered with something that is not a receipt (often a blurry photo).
    if (err instanceof SyntaxError) {
      return Response.json(
        { code: "unreadable", detail: "", error: "No receipt lines could be read from this file." },
        { status: 422 },
      );
    }
    // Every Gemini key's free quota is used up: say so plainly instead of
    // showing the raw API error.
    if (isQuotaError(err)) {
      return Response.json(
        { code: "quota", detail: "", error: "The daily Gemini quota is used up. Try again later." },
        { status: 429 },
      );
    }
    // A bad or missing key is a server setting: log it, never show it.
    if (/api[ _-]?key/i.test(message)) {
      console.warn("[receipt] Gemini rejected the API key:", message);
      return Response.json({ code: "read_failed", detail: "", error: "Could not read the receipt." }, { status: 502 });
    }
    return Response.json(
      { code: "read_failed", detail: message, error: `Could not read the receipt: ${message}` },
      { status: 502 },
    );
  }
}
