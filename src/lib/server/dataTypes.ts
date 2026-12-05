// The one interface every API route uses to read and write a user's data.
// Two implementations: Supabase (src/lib/server/supabaseData.ts) when the
// Supabase keys are set, SQLite (src/lib/db.ts) otherwise. Every call takes
// the user's id; nothing here can reach another user's rows.

import type { ParsedReceipt } from "../receipt.ts";
import type { Settings } from "../settings.ts";

export type FileBlob = { data: Uint8Array; type: string };

export type StoredReceipt = ParsedReceipt & {
  id: string;
  savedAt: string;
  fileType: string | null;
};

export type StoredFile = {
  receiptId: string;
  kind: "original" | "photo";
  lineKey?: string;
  type: string;
  size: number;
};

export type AccountExport = {
  exportedAt: string;
  receipts: StoredReceipt[];
  settings: Settings;
  files: StoredFile[];
};

export interface DataStore {
  listReceipts(userId: string): Promise<StoredReceipt[]>;
  getReceipt(userId: string, id: string): Promise<StoredReceipt | null>;
  // Scanning the same receipt again replaces the stored copy (and its file).
  saveReceipt(userId: string, id: string, r: ParsedReceipt, file: FileBlob | null): Promise<void>;
  // Replace the parsed data, keeping the file. False when there is no such receipt.
  updateReceiptData(userId: string, id: string, r: ParsedReceipt): Promise<boolean>;
  // Also deletes the receipt's file and product photos.
  deleteReceipt(userId: string, id: string): Promise<void>;
  deleteAllReceipts(userId: string): Promise<void>;
  getReceiptFile(userId: string, id: string): Promise<FileBlob | null>;
  // Returns the time it was saved; null when the receipt does not exist.
  saveItemPhoto(userId: string, receiptId: string, lineKey: string, photo: FileBlob): Promise<string | null>;
  getItemPhoto(userId: string, receiptId: string, lineKey: string): Promise<FileBlob | null>;
  deleteItemPhoto(userId: string, receiptId: string, lineKey: string): Promise<void>;
  getSettings(userId: string): Promise<Settings>;
  saveSettings(userId: string, settings: Settings): Promise<void>;
  exportAll(userId: string): Promise<AccountExport>;
  // Receipts, files, photos and settings. (The sign-in itself is removed by the route.)
  deleteAccountData(userId: string): Promise<void>;
}
