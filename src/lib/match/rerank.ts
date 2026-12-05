// The AI step of matching (PRD "AI architecture" point 2): for every line,
// pick one of its search candidates or none. One Gemini call per receipt.
// The model never sees a price to report and cannot invent a product:
// any EAN it returns that is not a candidate is thrown away in code.

import type { Scored } from "./products.ts";
import { MATCH_THINKING } from "../geminiModels.ts";

// Candidates shown to the model per line. On the test receipts the right
// product is in the top 6 for 123 of the 125 lines it is in the top 10 for,
// and a shorter list answers faster.
export const AI_CANDIDATES = 6;

export type RerankLine = {
  line: number; // index on the receipt
  rawName: string;
  name: string; // readable Hungarian name from the reader
  quantity: number;
  unitPrice: number;
  pack?: string;
  candidates: Scored[];
};

export type RerankResult = { line: number; ean: string | null; confidence: number; reason: string };

const schema = {
  type: "object",
  properties: {
    matches: {
      type: "array",
      items: {
        type: "object",
        properties: {
          line: { type: "number" },
          ean: { type: "string", description: "EAN of the chosen candidate, or \"none\"" },
          confidence: { type: "number", description: "0 to 1: how sure it is the same product" },
        },
        // No "reason": writing it out made the answer several times longer.
        required: ["line", "ean", "confidence"],
      },
    },
  },
  required: ["matches"],
};

export const rerankPrompt = `You match lines of a Hungarian shop receipt to products in the
Árfigyelő price table. For each line you get the text as printed, a readable
name, and up to 6 candidate products from the table.
Pick the candidate that is the SAME product: same kind, same brand (or the
chain's own brand), same flavour or fat %, and the same pack size when the
line shows one. If none is the same product, answer "none". Never answer an
EAN that is not in that line's candidates.
Confidence: 0.9+ when brand, product and size all agree; 0.6-0.8 when one
detail cannot be checked; below 0.5 when it is only the same kind of product.
Fresh fruit, vegetables and meat: a loose item sold by the kilo ("lédig",
"Ft/kg", "kg") is the same product as a pre-packed one of the same kind and
variety, so pick it, with confidence 0.5-0.65 (only the kind can be
checked, the price is per kilo). Compound names can be written apart
("koktél paradicsom" = "koktélparadicsom"); cherry tomato = koktélparadicsom.
Lines may start with a tax code ("C00", "A00"): ignore it.
"TS" = Tesco own brand, "SP" = Spar own brand. Receipt words are often cut
short ("TEJF" = tejföl, "KENY" = kenyér).`;

export function rerankInput(lines: RerankLine[]) {
  return lines.map((l) => ({
    line: l.line,
    printed: l.rawName,
    name: l.name,
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    pack: l.pack ?? null,
    candidates: l.candidates.slice(0, AI_CANDIDATES).map((c) => ({
      ean: c.ean,
      name: c.name,
      pack: c.packSize ?? null,
      chains: c.chains,
    })),
  }));
}

// Keep only answers that name one of that line's candidates.
export function validate(lines: RerankLine[], raw: unknown): RerankResult[] {
  const list = (raw as { matches?: unknown[] })?.matches;
  const out: RerankResult[] = [];
  for (const l of lines) {
    const m = Array.isArray(list)
      ? (list.find((x) => (x as { line?: number })?.line === l.line) as
          | { ean?: unknown; confidence?: unknown; reason?: unknown }
          | undefined)
      : undefined;
    const ean = typeof m?.ean === "string" ? m.ean.trim() : "";
    const known = l.candidates.slice(0, AI_CANDIDATES).some((c) => c.ean === ean);
    const conf = typeof m?.confidence === "number" ? Math.max(0, Math.min(1, m.confidence)) : 0;
    out.push({
      line: l.line,
      ean: known ? ean : null,
      confidence: known ? conf : 0,
      reason: typeof m?.reason === "string" ? m.reason : known ? "picked by AI" : "no candidate fits",
    });
  }
  return out;
}

// Without AI: the best search hit, with a confidence from its score and its
// lead over the runner-up.
export function fuzzyPick(l: RerankLine): RerankResult {
  const [a, b] = l.candidates;
  if (!a || a.score < 0.5) return { line: l.line, ean: null, confidence: 0, reason: "no close product" };
  const lead = b ? a.score - b.score : a.score;
  // Several near-equal hits (e.g. four "tejföl" packs) mean we cannot tell.
  const doubt = lead < 0.03 ? 0.6 : lead < 0.08 ? 0.8 : 1;
  const confidence = Math.round(Math.min(1, a.score) * doubt * 100) / 100;
  return { line: l.line, ean: a.ean, confidence, reason: "best text match" };
}

type GenAI = {
  models: {
    generateContent(req: unknown): Promise<{ text?: string }>;
  };
};

// Lines the text search already gets right: a strong top hit well ahead of
// the runner-up. They skip the AI. On the test receipts this is about half
// the lines, and 78 of 79 such picks were the right product.
export const clearHit = (l: RerankLine) => {
  const [a, b] = l.candidates;
  return !!a && a.score >= 0.9 && a.score - (b?.score ?? 0) >= 0.08;
};

// One call per 30 lines, all sent at once.
export async function rerank(
  ai: GenAI,
  model: string,
  lines: RerankLine[],
): Promise<RerankResult[]> {
  const batches: RerankLine[][] = [];
  for (let i = 0; i < lines.length; i += 30) batches.push(lines.slice(i, i + 30));
  const results = await Promise.all(
    batches.map(async (batch) => {
      const res = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [{ text: `${rerankPrompt}\n\nLines:\n${JSON.stringify(rerankInput(batch))}` }],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          temperature: 0,
          thinkingConfig: MATCH_THINKING,
        },
      });
      return validate(batch, JSON.parse(res.text ?? "{}"));
    }),
  );
  return results.flat();
}
