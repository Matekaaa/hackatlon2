// npm run data:move-to-account -- --email someone@example.com [--db data/receipts.db] [--dry-run]
// Copies every receipt of the local user (a SQLite database from before
// accounts, or used without Supabase keys), with its original file and
// product photos, into that person's Supabase account. Receipts the account
// already has are skipped. --dry-run only counts.
import type { ParsedReceipt } from "../src/lib/receipt.ts";
import { createSqliteData } from "../src/lib/db.ts";
import { createSupabaseData } from "../src/lib/server/supabaseData.ts";
import { adminClient, findUserByEmail } from "./supabaseAdmin.ts";

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const email = opt("--email");
const dbFile = opt("--db") ?? "data/receipts.db";
const dry = args.includes("--dry-run");
if (!email) {
  console.error("Usage: npm run data:move-to-account -- --email someone@example.com [--db data/receipts.db] [--dry-run]");
  process.exit(1);
}
const admin = adminClient();
if (!admin) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY first (.env.local).");
  process.exit(1);
}
const user = await findUserByEmail(admin, email);
if (!user) {
  console.error("No account with that email. Sign up in the app first.");
  process.exit(1);
}

const local = createSqliteData(dbFile);
const target = createSupabaseData(admin);
const dump = await local.exportAll("local");
const have = new Set((await target.listReceipts(user.id)).map((r) => r.id));
let moved = 0, skipped = 0, files = 0, photos = 0;
for (const r of dump.receipts) {
  if (have.has(r.id)) {
    skipped++;
    continue;
  }
  const { id } = r;
  const receipt: Record<string, unknown> = { ...r };
  delete receipt.id;
  delete receipt.savedAt;
  delete receipt.fileType;
  const file = await local.getReceiptFile("local", id);
  const lines = dump.files.filter((f) => f.kind === "photo" && f.receiptId === id);
  if (!dry) {
    await target.saveReceipt(user.id, id, receipt as unknown as ParsedReceipt, file);
    for (const p of lines) {
      const photo = await local.getItemPhoto("local", id, p.lineKey!);
      if (photo && (await target.saveItemPhoto(user.id, id, p.lineKey!, photo))) photos++;
    }
  } else photos += lines.length;
  if (file) files++;
  moved++;
}
local.close();
console.log(
  `${dry ? "Dry run: would move" : "Moved"} ${moved} receipts (${files} files, ${photos} product photos); ${skipped} already in the account.`,
);
