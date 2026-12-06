// Which Gemini model and how much "thinking" each AI step uses. Thinking is
// most of the wait: both models default to "medium", which made a 12-line
// receipt take ~15 s to read and ~5 s to match (timed on the live site,
// 5 Dec 2026). gemini-3.5-flash is deprecated and routed to 3.6 Flash.
// Type import only: the eval scripts load this with plain Node.

import type { ThinkingConfig, ThinkingLevel } from "@google/genai";

type Level = "MINIMAL" | "LOW" | "MEDIUM" | "HIGH";
const level = (v: string | undefined, fallback: Level): ThinkingConfig => {
  const x = (v ?? "").trim().toUpperCase();
  const l = x === "MINIMAL" || x === "LOW" || x === "MEDIUM" || x === "HIGH" ? x : fallback;
  return { thinkingLevel: l as ThinkingLevel };
};

// Reading the receipt photo (/api/receipt). GEMINI_MODEL still overrides it.
// Not "gemini-3.6-flash": on the live site (5 Dec 2026) it took 25-60 s and
// often hit Vercel's 60 s limit, where 3.5 Flash took 12-17 s.
export const SCAN_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
export const SCAN_THINKING = level(process.env.GEMINI_SCAN_THINKING, "LOW");

// Picking the Árfigyelő product from the search candidates (/api/match):
// a simple choice, so the fastest model with minimal thinking.
export const MATCH_MODEL = process.env.GEMINI_MATCH_MODEL || "gemini-3.5-flash-lite";
export const MATCH_THINKING = level(process.env.GEMINI_MATCH_THINKING, "MINIMAL");

// Polishing the claim letter (/api/claim): a short rewrite, so low thinking
// keeps it well under the route's time limit. GEMINI_MODEL still overrides it.
export const CLAIM_MODEL = process.env.GEMINI_CLAIM_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash";
export const CLAIM_THINKING = level(process.env.GEMINI_CLAIM_THINKING, "LOW");
