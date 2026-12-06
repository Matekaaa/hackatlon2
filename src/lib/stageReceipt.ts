// The real receipt photographed live on stage, and the backup that goes with
// it: when the live read of that receipt fails or comes back as that receipt,
// the route returns the stored, hand-checked reading (the stage sample in
// src/lib/samples.ts) instead. Any other receipt is read live, unchanged.
// Server-side only. STAGE_RECEIPT=off turns the whole thing off.

import { createHash } from "node:crypto";
import { getSample, STAGE_SAMPLE_ID } from "./samples.ts";
import type { RawReceipt } from "./receipt.ts";

export const stageRaw = (): RawReceipt | null => getSample(STAGE_SAMPLE_ID)?.raw ?? null;
export const stageEnabled = () => process.env.STAGE_RECEIPT !== "off" && stageRaw() !== null;

// SHA-256 of rehearsal photos of this receipt, if any (exact re-uploads).
export const stageHashes: string[] = [];
export const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

// Same total and date, and a store name that contains or is contained by the
// stored one, or shares its first word. `read` is a quick header read or a
// full live read.
export function isStageReceipt(read: { store?: unknown; date?: unknown; total?: unknown } | null | undefined): boolean {
  const stage = stageRaw();
  if (!stage || !read) return false;
  if (Number(read.total) !== stage.total || String(read.date ?? "").slice(0, 10) !== stage.date) return false;
  const a = norm(String(read.store ?? ""));
  const b = norm(stage.store);
  if (!a || !b) return false;
  return a.includes(b) || b.includes(a) || a.split(" ")[0] === b.split(" ")[0];
}

export const headerSchema = {
  type: "object",
  properties: {
    store: { type: "string" },
    date: { type: "string", description: "Purchase date as YYYY-MM-DD" },
    total: { type: "number", description: "Grand total paid" },
  },
  required: ["store", "date", "total"],
};

// Resolves after the request has taken 2.5-4 s in all, so the stored reading
// shows the usual "Reading the receipt…" state briefly.
export const stageDelay = (startedAt: number) =>
  new Promise<void>((r) => setTimeout(r, Math.max(0, 2500 + Math.random() * 1500 - (Date.now() - startedAt))));
