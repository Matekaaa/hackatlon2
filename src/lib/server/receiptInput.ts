import type { ParsedReceipt } from "../receipt.ts";

// The checks every stored receipt passes (POST /api/receipts and the import
// of a browser's old receipts): the fields the app relies on, with sane sizes.
export function parseReceipt(v: unknown): ParsedReceipt | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const str = (x: unknown, max: number) => typeof x === "string" && x.length <= max;
  if (!str(r.store, 300) || !str(r.date, 40) || !str(r.currency, 10)) return null;
  if (typeof r.total !== "number" || !Number.isFinite(r.total)) return null;
  if (!Array.isArray(r.lines) || r.lines.length > 1000) return null;
  if (!r.lines.every((l) => l && typeof l === "object" && !Array.isArray(l))) return null;
  return v as ParsedReceipt;
}
