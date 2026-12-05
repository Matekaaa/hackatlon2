import { GoogleGenAI } from "@google/genai";
import { matchLines } from "@/lib/match/match";
import { ensureProducts } from "@/lib/match/products";
import type { ParsedReceipt } from "@/lib/receipt";

// gemini-3.5-flash is on the Gemini API free tier. Override with GEMINI_MODEL.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";

// POST a read receipt (JSON, as /api/receipt returned it). Returns the same
// receipt with an Árfigyelő match on every grocery and drugstore line.
// Without GEMINI_API_KEY the best text match is used, marked "fuzzy".
// 503 with code "no_data" when the table is not loaded (npm run data:arfigyelo).
export async function POST(request: Request) {
  let r: ParsedReceipt;
  try {
    r = (await request.json()) as ParsedReceipt;
    if (!r || typeof r.store !== "string" || !Array.isArray(r.lines)) throw new Error();
  } catch {
    return Response.json({ code: "bad_receipt", error: "Missing or invalid receipt." }, { status: 400 });
  }

  await ensureProducts();
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = apiKey ? { client: new GoogleGenAI({ apiKey }), model: MODEL } : null;
  try {
    const res = await matchLines(r, ai);
    if (!res) {
      return Response.json(
        { code: "no_data", error: "The Árfigyelő table is not loaded. Run npm run data:arfigyelo." },
        { status: 503 },
      );
    }
    const lines = r.lines.map((l, i) => ({ ...l, match: res.matches[i] }));
    return Response.json({ ...r, lines, match: res.info });
  } catch (err) {
    console.error("Árfigyelő matching failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ code: "match_failed", error: message }, { status: 500 });
  }
}
