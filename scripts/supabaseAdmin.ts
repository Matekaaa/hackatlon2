// Shared by the account scripts: the admin client (secret key) and a lookup of
// a user by email. Reads the Supabase variables from the environment
// (.env.local is loaded by the npm scripts).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

export function adminClient(): SupabaseClient | null {
  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  const key = env("SUPABASE_SECRET_KEY");
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function findUserByEmail(admin: SupabaseClient, email: string) {
  const want = email.toLowerCase();
  for (let page = 1; page < 100; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Listing users failed: ${error.message}`);
    const hit = data.users.find((u) => u.email?.toLowerCase() === want);
    if (hit) return hit;
    if (data.users.length < 1000) return null;
  }
  return null;
}
