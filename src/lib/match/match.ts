// Match the consumable lines of a receipt to Árfigyelő products (PRD F3):
// search candidates in code, then the AI picks one (or none).
// Server only. Relative .ts imports: the eval script runs this with Node.

import { chainName } from "../chains.ts";
import { categories } from "../categories.ts";
import { lineKind, type Kind } from "../classify.ts";
import { categoryVocab, dataInfo, findCandidates, isTrackedChain } from "./products.ts";
import { gate } from "./gate.ts";
import { sameLine } from "./pick.ts";
import { formatPack, parsePack } from "./normalize.ts";
import { clearHit, fuzzyPick, rerank, type RerankLine, type RerankResult } from "./rerank.ts";
import { categoryOf } from "../savings/equivalents.ts";
import { MATCH_THRESHOLD, type LineMatch, type MatchInfo } from "./types.ts";

type Line = {
  rawName: string;
  productName: string;
  productNameHu?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  category: string;
  warrantyYears?: number;
  kind?: Kind;
  kindEdited?: boolean;
  drink?: boolean;
  vintage?: number | null;
  ageYears?: number | null;
};

const consumable = new Set(categories.filter((c) => !c.durable && !c.group && c.slug !== "other").map((c) => c.slug));
const notAProduct = /betetdij|betét|visszavalt|kedvezm|engedm|kupon|akcio -|^-/i;

// Lines worth matching: consumable products with a price. The line's own
// kind decides too (F6): glasses filed under Drugstore are not looked up.
export function matchable(
  l: Line,
  receipt: { date: string; currency: string } = { date: "", currency: "HUF" },
): boolean {
  return (
    consumable.has(l.category) &&
    lineKind(l, receipt).kind === "consumable" &&
    l.lineTotal > 0 &&
    !l.warrantyYears &&
    !notAProduct.test(l.rawName.normalize("NFD").replace(/[̀-ͯ]/g, ""))
  );
}

export type GenAI = Parameters<typeof rerank>[0];

export async function matchLines(
  receipt: { store: string; date?: string; currency?: string; lines: Line[] },
  ai: { client: GenAI; model: string } | null,
): Promise<{ matches: (LineMatch | null)[]; info: MatchInfo } | null> {
  const info0 = dataInfo();
  if (!info0) return null; // no table loaded
  const t0 = Date.now();
  const chain = chainName(receipt.store);
  const tracked = isTrackedChain(chain);

  const vocab = categoryVocab();
  const todo: RerankLine[] = [];
  // A line printed twice is matched once and the answer copied, so the two
  // can never disagree (and the AI request is shorter).
  const firstOf = new Map<string, number>(); // sameLine key -> first line index
  const copies: [number, number][] = []; // [line, first line]
  receipt.lines.forEach((l, i) => {
    if (!matchable(l, { date: receipt.date ?? "", currency: receipt.currency ?? "HUF" })) return;
    const key = sameLine(l.rawName);
    const first = firstOf.get(key);
    if (first != null) {
      copies.push([i, first]);
      return;
    }
    firstOf.set(key, i);
    const texts = [l.rawName, l.productNameHu ?? "", l.productName].filter(Boolean);
    todo.push({
      line: i,
      rawName: l.rawName,
      name: l.productNameHu || l.productName,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      pack: formatPack(parsePack(l.rawName) ?? parsePack(l.productNameHu ?? "")),
      // Impossible candidates (wrong kind, size or brand) never reach the
      // clear-hit check, the AI or the category guess.
      candidates: gate(l, findCandidates(texts.slice(0, 2), tracked ? chain : null, 20), vocab).slice(0, 10),
    });
  });
  const tSearch = Date.now();

  let picks: RerankResult[];
  let method: "ai" | "fuzzy" = "fuzzy";
  const withCands = todo.filter((l) => l.candidates.length > 0);
  // Clear text hits are taken as they are; only the doubtful lines go to the AI.
  const clear = ai ? withCands.filter(clearHit) : [];
  const doubtful = ai ? withCands.filter((l) => !clearHit(l)) : [];
  const aiLines = new Set<number>();
  if (ai && doubtful.length > 0) {
    try {
      picks = [...clear.map(fuzzyPick), ...(await rerank(ai.client, ai.model, doubtful))];
      for (const l of doubtful) aiLines.add(l.line);
      method = "ai";
    } catch (err) {
      console.warn("[match] AI check failed, using text match only", err);
      picks = withCands.map(fuzzyPick);
    }
  } else {
    picks = withCands.map(fuzzyPick);
  }
  const tAi = Date.now();
  console.log(
    `[match] ${todo.length} lines (${aiLines.size} to AI): search ${tSearch - t0} ms, ${method} ${tAi - tSearch} ms`,
  );

  const matches: (LineMatch | null)[] = receipt.lines.map(() => null);
  for (const l of todo) {
    const p = picks.find((x) => x.line === l.line);
    const chosen = p?.ean ? l.candidates.find((c) => c.ean === p.ean) : undefined;
    const rest = l.candidates.filter((c) => c !== chosen);
    const top3 = (chosen ? [chosen, ...rest] : rest).slice(0, 3).map(strip);
    // Category level (F5b): the trusted product's category, else the one the
    // search candidates agree on.
    const sure = chosen && (p?.confidence ?? 0) >= MATCH_THRESHOLD ? chosen : undefined;
    const cat = categoryOf(sure, l.candidates);
    matches[l.line] = {
      categoryId: cat?.id ?? null,
      categoryName: cat?.name ?? null,
      categoryConfidence: cat?.confidence ?? 0,
      ean: chosen?.ean ?? null,
      name: chosen?.name,
      chain: chosen?.chain,
      packSize: chosen?.packSize,
      confidence: chosen ? (p?.confidence ?? 0) : 0,
      reason: p?.reason,
      method: aiLines.has(l.line) ? "ai" : "fuzzy",
      storeTracked: tracked,
      candidates: top3,
    };
  }
  for (const [i, first] of copies) {
    const m = matches[first];
    matches[i] = m && { ...m, candidates: m.candidates.map((c) => ({ ...c, chains: [...c.chains] })) };
  }
  return {
    matches,
    info: { dataDate: info0.fileDate, matchedAt: new Date().toISOString(), method, ms: tAi - t0 },
  };
}

// Candidates as stored on the line (no search internals).
function strip<T extends { score?: number; pack?: unknown; packFit?: unknown }>(c: T) {
  const { score: _s, pack: _p, packFit: _f, ...rest } = c;
  void _s;
  void _p;
  void _f;
  return rest;
}
