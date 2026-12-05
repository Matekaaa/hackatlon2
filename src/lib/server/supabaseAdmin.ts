import "server-only";
import { createClient } from "@supabase/supabase-js";

// Admin client with the secret key: bypasses row-level security. Used only to
// delete an account's sign-in and to reset the shared demo account.
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
