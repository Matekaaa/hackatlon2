import { readFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { geminiKey } from "@/lib/geminiKey";
import {
  finishReceipt,
  receiptJsonSchema,
  receiptPrompt,
  sampleReceipt,
  type ParsedReceipt,
  type RawReceipt,
} from "@/lib/receipt";

// Scanning only reads the receipt. Nothing is saved until the user presses
// "Add receipt" on the review screen (POST /api/receipts).
const reply = (r: ParsedReceipt) => Response.json(r);

const samplePath = () => path.join(process.cwd(), "public", "sample-receipt.png");

// gemini-3.5-flash is on the Gemini API free tier. Override with GEMINI_MODEL.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
// Vercel refuses request bodies over ~4.5 MB before this route runs; the
// page shrinks photos first (src/lib/upload.ts), so this is a backstop.
const MAX_BYTES = 4 * 1024 * 1024;

const emailNote = `This is an order confirmation or e-receipt email, not a photo.
Read the ordered items as receipt lines; shipping and handling fees are lines too.
Use the order or invoice date, and the shop (not the delivery company) as store.`;

// Gemini can take 10-30 s on a long receipt. Without Fluid compute Vercel's
// default limit is 10 s, which cuts the read off with a plain-text 504.
export const maxDuration = 60;

// POST multipart/form-data with either a "file" (image, PDF, or the text of
// an order email)
// or "sample=1" to read public/sample-receipt.png.
// Errors carry a `code` the page translates (see errors in src/lib/i18n.ts).
export async function POST(request: Request) {
  const form = await request.formData();
  const useSample = form.get("sample") === "1";
  const apiKey = geminiKey();

  let data: Buffer;
  let mimeType: string;

  if (useSample) {
    // No key: return the known answer for the sample, marked as a mock.
    data = await readFile(samplePath());
    if (!apiKey) {
      return reply(finishReceipt(sampleReceipt, "mock"));
    }
    mimeType = "image/png";
  } else {
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ code: "no_file", error: "No file uploaded." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return Response.json(
        { code: "too_large", error: "File is larger than 4 MB." },
        { status: 413 },
      );
    }
    const isText = file.type.startsWith("text/plain");
    if (!file.type.startsWith("image/") && file.type !== "application/pdf" && !isText) {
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
    mimeType = isText ? "text/plain" : file.type;
  }

  // An order email imported from Gmail (idea #17, src/lib/gmail.ts) arrives
  // as its text; photos and PDFs go in as inline files.
  const input =
    mimeType === "text/plain"
      ? { text: `${emailNote}\n\n${data.toString("utf8")}` }
      : { inlineData: { data: data.toString("base64"), mimeType } };

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts: [
            input,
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
    return reply(finishReceipt(raw, "gemini", MODEL));
  } catch (err) {
    console.error("Gemini receipt read failed", err);
    const message = err instanceof Error ? err.message : String(err);
    // The free Gemini quota is used up for the day: say so plainly instead of
    // showing the raw API error.
    if (/\b429\b|RESOURCE_EXHAUSTED|quota/i.test(message)) {
      return Response.json(
        { code: "quota", detail: "", error: "The daily Gemini quota is used up. Try again later." },
        { status: 429 },
      );
    }
    return Response.json(
      { code: "read_failed", detail: message, error: `Could not read the receipt: ${message}` },
      { status: 502 },
    );
  }
}
