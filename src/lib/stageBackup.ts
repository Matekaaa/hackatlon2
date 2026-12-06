// Server-side backup for the stage receipt: when the live read of an uploaded
// photo fails, or comes back as the stage receipt, the route returns the stored
// reading (src/lib/stageReceipt.ts, the same one the browser loads). Any other
// receipt is read live, unchanged. STAGE_RECEIPT=off turns it off.

import { createHash } from "node:crypto";
import { stageReceipt, stageHashes } from "./stageReceipt.ts";

// The demo override: on only when STAGE_RECEIPT_ALWAYS is "on" (or "1"/"true").
export const stageAlways = () => /^(on|1|true)$/i.test(process.env.STAGE_RECEIPT_ALWAYS ?? "");
export const stageBackupOn = () => process.env.STAGE_RECEIPT !== "off";
export const fileHashIsStage = (b: Buffer) => stageHashes.includes(createHash("sha256").update(b).digest("hex"));

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

// Exact total and date, and a store name that contains or is contained by the
// stored one, or shares its first word. `read` is a quick header read or a
// full live read.
export function readIsStage(read: { store?: unknown; date?: unknown; total?: unknown } | null | undefined): boolean {
  if (!read) return false;
  if (Number(read.total) !== stageReceipt.total || String(read.date ?? "").slice(0, 10) !== stageReceipt.date) return false;
  const a = norm(String(read.store ?? ""));
  const b = norm(stageReceipt.store);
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

// Resolves once the request has taken 2.5-4 s in all.
export const stageDelay = (startedAt: number) =>
  new Promise<void>((r) => setTimeout(r, Math.max(0, 2500 + Math.random() * 1500 - (Date.now() - startedAt))));
