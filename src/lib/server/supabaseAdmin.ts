import "server-only";
import { createClient } from "@supabase/supabase-js";

// Admin client with the secret key: bypasses row-level security. Used only to
// create a sign-in without a confirmation email, delete an account's sign-in
// and reset the shared demo account.
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Hackathon: no email verification. Marks a sign-in made before that (still
// waiting for its confirmation email) as confirmed. True when one was found.
export async function confirmEmail(email: string): Promise<boolean> {
  const admin = supabaseAdmin();
  const want = email.toLowerCase();
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return false;
    const hit = data.users.find((u) => u.email?.toLowerCase() === want);
    if (hit) {
      if (hit.email_confirmed_at) return false;
      const { error: e } = await admin.auth.admin.updateUserById(hit.id, { email_confirm: true });
      return !e;
    }
    if (data.users.length < 1000) return false;
  }
  return false;
}
