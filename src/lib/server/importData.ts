import { receiptId, type ParsedReceipt } from "../receipt.ts";
import { mergeSettings, validateSettings } from "../settings.ts";
import type { DataStore } from "./dataTypes.ts";

// See POST /api/account/import. Pure apart from the data store, so unit tests
// run it on SQLite.
export async function importIntoAccount(
  data: DataStore,
  userId: string,
  body: { receipts?: unknown; settings?: unknown },
  parse: (v: unknown) => ParsedReceipt | null,
) {
  const have = new Set((await data.listReceipts(userId)).map((r) => r.id));
  let added = 0;
  let skipped = 0;
  let invalid = 0;
  for (const raw of Array.isArray(body.receipts) ? body.receipts.slice(0, 2000) : []) {
    const r = parse(raw);
    if (!r) {
      invalid++;
      continue;
    }
    // Drop the browser-only fields; the id is worked out again.
    const rest: Record<string, unknown> = { ...r };
    delete rest.id;
    delete rest.savedAt;
    delete rest.fileType;
    const clean = rest as ParsedReceipt;
    const id = receiptId(clean);
    if (have.has(id)) {
      skipped++;
      continue;
    }
    await data.saveReceipt(userId, id, clean, null);
    have.add(id);
    added++;
  }
  const settings = mergeSettings(await data.getSettings(userId), validateSettings(body.settings));
  await data.saveSettings(userId, settings);
  return { added, skipped, invalid };
}
