// The shared demo account's data: the sample receipts (src/lib/samples.ts)
// as the app would store them (Árfigyelő matches and savings when the table
// is loaded), their images, and a couple of starred items. The only sample
// left is the demo receipt, which is added live, so a reset leaves the
// account empty. Used by scripts/seed-demo.ts and POST
// /api/account/demo-reset. No real user data.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { matchLines } from "../match/match.ts";
import { dataInfo, ensureProducts } from "../match/products.ts";
import { receiptId, type ParsedReceipt } from "../receipt.ts";
import { DEMO_SAMPLE_ID, sampleResult, samples } from "../samples.ts";
import { tablePrices } from "../savings/prices.ts";
import { buildReport, priceCheckOf } from "../savings/report.ts";
import type { Settings } from "../settings.ts";
import type { DataStore } from "./dataTypes.ts";

async function withPrices(r: ParsedReceipt): Promise<ParsedReceipt> {
  try {
    await ensureProducts();
    const m = await matchLines(r, null);
    if (!m) return r;
    let out: ParsedReceipt = { ...r, lines: r.lines.map((l, i) => ({ ...l, match: m.matches[i] })), match: m.info };
    const prices = tablePrices();
    const info = dataInfo();
    if (prices && info) {
      const savings = buildReport(out, prices, { dataDate: info.fileDate });
      out = { ...out, savings, priceCheck: priceCheckOf(savings) };
    }
    return out;
  } catch {
    // No Árfigyelő table: the receipts are still useful without prices.
    return r;
  }
}

// Wipe the user's data and load the demo receipts and settings.
export async function seedDemo(data: DataStore, userId: string, publicDir = path.join(process.cwd(), "public")) {
  await data.deleteAccountData(userId);
  const starred: string[] = [];
  // The big demo receipt is left out: it is added live on stage (one tap in
  // the sample picker), where an already-saved copy would show the
  // "already uploaded" warning.
  const seeded = samples.filter((s) => s.id !== DEMO_SAMPLE_ID);
  for (const s of seeded) {
    const r = await withPrices(sampleResult(s));
    const id = receiptId(r);
    const image = await readFile(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ publicDir, s.image)).catch(() => null);
    await data.saveReceipt(userId, id, r, image ? { data: image, type: "image/png" } : null);
    // Star the most expensive item of each receipt (the item key is receiptId#index).
    let best = -1;
    r.lines.forEach((l, i) => {
      if (l.lineTotal >= 10_000 && (best < 0 || l.lineTotal > r.lines[best].lineTotal)) best = i;
    });
    if (best >= 0 && starred.length < 3) starred.push(`${id}#${best}`);
  }
  const settings: Settings = { starred };
  await data.saveSettings(userId, settings);
  return { receipts: seeded.length, starred: starred.length };
}
