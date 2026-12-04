import { readFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import {
  finishReceipt,
  receiptId,
  receiptJsonSchema,
  receiptPrompt,
  sampleReceipt,
  type ParsedReceipt,
  type RawReceipt,
} from "@/lib/receipt";
import { saveReceipt } from "@/lib/db";

// Keep every scanned receipt, with its original file, in the database.
// A failed save (e.g. a read-only disk) is logged and never blocks the scan.
function saved(r: ParsedReceipt, file: { data: Buffer; type: string } | null) {
  try {
    saveReceipt(receiptId(r), r, file);
  } catch (err) {
    console.error("Saving the receipt to the database failed", err);
  }
  return Response.json(r);
}

const samplePath = () => path.join(process.cwd(), "public", "sample-receipt.png");

// gemini-3.5-flash is on the Gemini API free tier. Override with GEMINI_MODEL.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const MAX_BYTES = 10 * 1024 * 1024;

// POST multipart/form-data with either a "file" (image or PDF)
// or "sample=1" to read public/sample-receipt.png.
// Errors carry a `code` the page translates (see errors in src/lib/i18n.ts).
export async function POST(request: Request) {
  const form = await request.formData();
  const useSample = form.get("sample") === "1";
  const apiKey = process.env.GEMINI_API_KEY;

  let data: Buffer;
  let mimeType: string;

  if (useSample) {
    // No key: return the known answer for the sample, marked as a mock.
    data = await readFile(samplePath());
    if (!apiKey) {
      return saved(finishReceipt(sampleReceipt, "mock"), {
        data,
        type: "image/png",
      });
    }
    mimeType = "image/png";
  } else {
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ code: "no_file", error: "No file uploaded." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return Response.json(
        { code: "too_large", error: "File is larger than 10 MB." },
        { status: 413 },
      );
    }
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      return Response.json(
        { code: "bad_type", error: "Upload an image or a PDF." },
        { status: 415 },
      );
    }
    if (!apiKey) {
      return Response.json(
        {
          code: "no_key",
          error:
            "GEMINI_API_KEY is not set. Add it to .env.local, or try the sample receipt.",
        },
        { status: 500 },
      );
    }
    data = Buffer.from(await file.arrayBuffer());
    mimeType = file.type;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { data: data.toString("base64"), mimeType } },
            { text: receiptPrompt },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: receiptJsonSchema,
        temperature: 0,
      },
    });
    const raw = JSON.parse(response.text ?? "") as RawReceipt;
    return saved(finishReceipt(raw, "gemini", MODEL), { data, type: mimeType });
  } catch (err) {
    console.error("Gemini receipt read failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return Response.json(
      { code: "read_failed", detail: message, error: `Could not read the receipt: ${message}` },
      { status: 502 },
    );
  }
}
