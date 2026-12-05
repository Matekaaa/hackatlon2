// Which kind of sign-in this server uses. Pure, so unit tests can check it.
// - "supabase": NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
//   are set; users sign in with Supabase Auth.
// - "local": no keys; everyone is the single user "local", as before accounts.
// - "test": AFTERBUY_TEST_AUTH=1 (end-to-end tests only): a cookie picks the
//   user. Never allowed together with Supabase keys or on Vercel.

export type AuthMode = "supabase" | "local" | "test";

export type AppUser = { id: string; email: string | null; isDemo: boolean };

export const LOCAL_USER: AppUser = { id: "local", email: null, isDemo: false };
export const TEST_COOKIE = "afterbuy-test-user";

type Env = Record<string, string | undefined>;

export const supabaseConfigured = (env: Env = process.env) =>
  Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export function authMode(env: Env = process.env): AuthMode {
  if (env.AFTERBUY_TEST_AUTH === "1") {
    if (supabaseConfigured(env)) {
      throw new Error("AFTERBUY_TEST_AUTH must not be set together with Supabase keys.");
    }
    if (env.VERCEL) throw new Error("AFTERBUY_TEST_AUTH must never be set on Vercel.");
    return "test";
  }
  return supabaseConfigured(env) ? "supabase" : "local";
}

// Test mode: no cookie is the local user, "signed-out" is nobody, any other
// short name is the user "test:<name>".
export function testUser(cookie: string | undefined): AppUser | null {
  if (cookie === undefined || cookie === "") return LOCAL_USER;
  if (cookie === "signed-out") return null;
  if (!/^[a-z0-9_-]{1,40}$/i.test(cookie)) return null;
  return { id: `test:${cookie}`, email: `${cookie}@test.invalid`, isDemo: false };
}
