// npm run test:supabase
// Live check of row-level security on a real Supabase project. Without the
// keys it prints a skip line and exits 0. With them it creates two throwaway
// users, proves that B cannot read or change A's rows or files, deletes both
// the way the app deletes an account, and checks nothing of them is left.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseData, receiptFolder, BUCKET } from "../src/lib/server/supabaseData.ts";
import { adminClient, env } from "./supabaseAdmin.ts";

const url = env("NEXT_PUBLIC_SUPABASE_URL");
const publishable = env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const admin = adminClient();
if (!url || !publishable || !admin) {
  console.log("skipped: no Supabase keys");
  process.exit(0);
}

const password = randomBytes(18).toString("base64url");
const tag = randomBytes(4).toString("hex");
async function makeUser(name: string) {
  const email = `rls-check-${name}-${tag}@example.com`;
  const { data, error } = await admin!.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  const client = createClient(url!, publishable!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw new Error(`signIn failed: ${e2.message}`);
  return { id: data.user.id, client };
}

const a = await makeUser("a");
const b = await makeUser("b");
let ok = false;
try {
  const id = "RLS Check Store|2026-01-01|100";
  const receipt = { store: "RLS Check Store", date: "2026-01-01", total: 100, currency: "HUF", lines: [] };
  // A saves a receipt with a file, as the app does (as A, through RLS).
  await createSupabaseData(a.client).saveReceipt(a.id, id, receipt as never, {
    data: new TextEncoder().encode("not a real image"),
    type: "image/png",
  });
  const path = `${receiptFolder(a.id, id)}/original`;

  // B sees none of A's rows, even when asking for them by id.
  const rows = await b.client.from("receipts").select("id").eq("user_id", a.id);
  assert.equal(rows.data?.length ?? 0, 0, "B could read A's receipts");
  const all = await b.client.from("receipts").select("id");
  assert.equal(all.data?.length ?? 0, 0, "B sees rows that are not B's");
  // B cannot download A's file.
  const dl = await b.client.storage.from(BUCKET).download(path);
  assert.ok(dl.error, "B could download A's file");
  // B cannot write rows or files as A.
  const ins = await b.client.from("receipts").insert({ ...receipt, user_id: a.id, id: "x", data: receipt });
  assert.ok(ins.error, "B could insert a row for A");
  const up = await b.client.storage.from(BUCKET).upload(`${a.id}/intruder`, new Uint8Array([1]));
  assert.ok(up.error, "B could upload into A's folder");
  // Signed out (anon) sees nothing either.
  const anon = createClient(url!, publishable!, { auth: { persistSession: false } });
  const anonRows = await anon.from("receipts").select("id");
  assert.equal(anonRows.data?.length ?? 0, 0, "Signed-out visitors can read receipts");
  // A still sees their own receipt and file.
  assert.equal((await a.client.from("receipts").select("id")).data?.length, 1, "A cannot read A's receipt");
  assert.ok(!(await a.client.storage.from(BUCKET).download(path)).error, "A cannot download A's file");
  ok = true;
} finally {
  // Delete both as the app deletes an account: data, files, then the sign-in.
  for (const u of [a, b]) {
    await createSupabaseData(admin).deleteAccountData(u.id);
    await admin.auth.admin.deleteUser(u.id);
    const left: { data: unknown[] | null } = await admin.from("receipts").select("id").eq("user_id", u.id);
    const files: { data: unknown[] | null } = await admin.storage.from(BUCKET).list(u.id);
    assert.equal(left.data?.length ?? 0, 0, "rows left after deleting the account");
    assert.equal(files.data?.length ?? 0, 0, "files left after deleting the account");
  }
}
console.log(ok ? "Supabase RLS check passed: users are isolated, and deleting an account leaves nothing." : "failed");
