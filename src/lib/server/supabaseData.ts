// Supabase back end: receipts and settings in Postgres, original files and
// product photos in the private Storage bucket "receipts". Used with the
// per-request client of the signed-in user (publishable key + their
// cookies), so row-level security applies to every query; the scripts pass
// an admin client instead. Either way every query also names the user.
//
// Object paths: <user_id>/<sha256(receiptId)>/original and
// <user_id>/<sha256(receiptId)>/lines/<sha256(lineKey)>; the raw ids hold
// "|", "/" and "%", which do not belong in a path.

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ParsedReceipt } from "../receipt.ts";
import { validateSettings } from "../settings.ts";
import type { AccountExport, DataStore, FileBlob, StoredFile, StoredReceipt } from "./dataTypes.ts";

export const BUCKET = "receipts";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const receiptFolder = (userId: string, id: string) => `${userId}/${sha(id)}`;
const originalPath = (userId: string, id: string) => `${receiptFolder(userId, id)}/original`;
const photoPath = (userId: string, id: string, lineKey: string) =>
  `${receiptFolder(userId, id)}/lines/${sha(lineKey)}`;

type Row = { id: string; saved_at: string; data: ParsedReceipt; file_type: string | null };
const toReceipt = (row: Row): StoredReceipt => ({
  ...row.data,
  id: row.id,
  savedAt: row.saved_at,
  fileType: row.file_type,
});

function fail(what: string, error: { message: string } | null): never {
  // The message only: never the receipt or the user's details.
  throw new Error(`Supabase ${what} failed: ${error?.message ?? "unknown error"}`);
}

export function createSupabaseData(sb: SupabaseClient): DataStore {
  const storage = () => sb.storage.from(BUCKET);

  async function upload(p: string, f: FileBlob) {
    const { error } = await storage().upload(p, f.data, { contentType: f.type, upsert: true });
    if (error) fail("upload", error);
  }
  async function download(p: string | null | undefined, type?: string | null): Promise<FileBlob | null> {
    if (!p) return null;
    const { data, error } = await storage().download(p);
    if (error || !data) return null;
    return { data: new Uint8Array(await data.arrayBuffer()), type: type || data.type || "application/octet-stream" };
  }

  // Every object under a folder (Storage lists one level at a time).
  async function listAll(prefix: string): Promise<{ path: string; size: number }[]> {
    const out: { path: string; size: number }[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await storage().list(prefix, { limit: 1000, offset });
      if (error) fail("list", error);
      if (!data?.length) break;
      for (const o of data) {
        const p = `${prefix}/${o.name}`;
        // Folders come back without an id.
        if (o.id == null) out.push(...(await listAll(p)));
        else out.push({ path: p, size: Number(o.metadata?.size ?? 0) });
      }
      if (data.length < 1000) break;
    }
    return out;
  }
  async function removeFolder(prefix: string) {
    const paths = (await listAll(prefix)).map((o) => o.path);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await storage().remove(paths.slice(i, i + 100));
      if (error) fail("remove", error);
    }
  }

  async function getRow(userId: string, id: string) {
    const { data, error } = await sb
      .from("receipts")
      .select("id, saved_at, data, file_type, file_path")
      .eq("user_id", userId)
      .eq("id", id)
      .maybeSingle();
    if (error) fail("select", error);
    return data as (Row & { file_path: string | null }) | null;
  }

  async function getSettings(userId: string) {
    const { data, error } = await sb.from("user_settings").select("data").eq("user_id", userId).maybeSingle();
    if (error) fail("select settings", error);
    return validateSettings(data?.data ?? {});
  }

  async function listReceipts(userId: string) {
    const { data, error } = await sb
      .from("receipts")
      .select("id, saved_at, data, file_type")
      .eq("user_id", userId)
      .order("date", { ascending: false });
    if (error) fail("select", error);
    return ((data ?? []) as Row[]).map(toReceipt);
  }

  async function deleteAllReceipts(userId: string) {
    const { error } = await sb.from("receipts").delete().eq("user_id", userId);
    if (error) fail("delete", error);
    await removeFolder(userId);
  }

  return {
    listReceipts,
    async getReceipt(userId, id) {
      const row = await getRow(userId, id);
      return row ? toReceipt(row) : null;
    },
    async saveReceipt(userId, id, r, file) {
      const old = await getRow(userId, id);
      const p = file ? originalPath(userId, id) : null;
      if (file) await upload(p!, file);
      else if (old?.file_path) await storage().remove([old.file_path]);
      const { error } = await sb.from("receipts").upsert({
        user_id: userId,
        id,
        saved_at: new Date().toISOString(),
        store: r.store,
        date: r.date,
        total: r.total,
        currency: r.currency,
        data: r,
        file_path: p,
        file_type: file?.type ?? null,
      });
      if (error) fail("save", error);
    },
    async updateReceiptData(userId, id, r) {
      const { data, error } = await sb
        .from("receipts")
        .update({ data: r, total: r.total })
        .eq("user_id", userId)
        .eq("id", id)
        .select("id");
      if (error) fail("update", error);
      return (data?.length ?? 0) > 0;
    },
    async deleteReceipt(userId, id) {
      const { error } = await sb.from("receipts").delete().eq("user_id", userId).eq("id", id);
      if (error) fail("delete", error);
      await removeFolder(receiptFolder(userId, id));
    },
    deleteAllReceipts,
    async getReceiptFile(userId, id) {
      const row = await getRow(userId, id);
      return download(row?.file_path, row?.file_type);
    },
    async saveItemPhoto(userId, receiptId, lineKey, photo) {
      if (!(await getRow(userId, receiptId))) return null;
      const p = photoPath(userId, receiptId, lineKey);
      await upload(p, photo);
      const savedAt = new Date().toISOString();
      const { error } = await sb.from("item_photos").upsert({
        user_id: userId,
        receipt_id: receiptId,
        line_key: lineKey,
        path: p,
        type: photo.type,
        saved_at: savedAt,
      });
      if (error) fail("save photo", error);
      return savedAt;
    },
    async getItemPhoto(userId, receiptId, lineKey) {
      const { data, error } = await sb
        .from("item_photos")
        .select("path, type")
        .eq("user_id", userId)
        .eq("receipt_id", receiptId)
        .eq("line_key", lineKey)
        .maybeSingle();
      if (error || !data) return null;
      return download(data.path, data.type);
    },
    async deleteItemPhoto(userId, receiptId, lineKey) {
      const { error } = await sb
        .from("item_photos")
        .delete()
        .eq("user_id", userId)
        .eq("receipt_id", receiptId)
        .eq("line_key", lineKey);
      if (error) fail("delete photo", error);
      await storage().remove([photoPath(userId, receiptId, lineKey)]);
    },
    getSettings,
    async saveSettings(userId, settings) {
      const { error } = await sb
        .from("user_settings")
        .upsert({ user_id: userId, data: validateSettings(settings), updated_at: new Date().toISOString() });
      if (error) fail("save settings", error);
    },
    async exportAll(userId): Promise<AccountExport> {
      const receipts = await listReceipts(userId);
      const { data: rows } = await sb.from("receipts").select("id, file_path, file_type").eq("user_id", userId);
      const { data: photos } = await sb
        .from("item_photos")
        .select("receipt_id, line_key, path, type")
        .eq("user_id", userId);
      const sizes = new Map((await listAll(userId)).map((o) => [o.path, o.size]));
      const files: StoredFile[] = [
        ...(rows ?? [])
          .filter((r) => r.file_path)
          .map((r) => ({ receiptId: r.id, kind: "original" as const, type: r.file_type ?? "", size: sizes.get(r.file_path!) ?? 0 })),
        ...(photos ?? []).map((p) => ({
          receiptId: p.receipt_id,
          kind: "photo" as const,
          lineKey: p.line_key,
          type: p.type,
          size: sizes.get(p.path) ?? 0,
        })),
      ];
      return { exportedAt: new Date().toISOString(), receipts, settings: await getSettings(userId), files };
    },
    async deleteAccountData(userId) {
      await deleteAllReceipts(userId);
      const { error } = await sb.from("user_settings").delete().eq("user_id", userId);
      if (error) fail("delete settings", error);
    },
  };
}
