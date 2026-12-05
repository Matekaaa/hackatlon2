import "server-only";
import { createSqliteData } from "../db";
import { authMode } from "./authMode";
import type { DataStore } from "./dataTypes";
import { createSupabaseData } from "./supabaseData";
import { supabaseServer } from "./supabaseServer";

export type { DataStore, FileBlob, StoredReceipt } from "./dataTypes";

let sqlite: DataStore | null = null;

// The data store for this request: Supabase as the signed-in user when
// configured, else the local SQLite file. Every call still takes the user id
// from requireUser().
export async function getData(): Promise<DataStore> {
  if (authMode() === "supabase") return createSupabaseData(await supabaseServer());
  return (sqlite ??= createSqliteData());
}
