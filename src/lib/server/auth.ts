import "server-only";
import { cookies } from "next/headers";
import { authMode, LOCAL_USER, TEST_COOKIE, testUser, type AppUser } from "./authMode";
import { supabaseServer } from "./supabaseServer";

export type { AppUser } from "./authMode";
export type SessionUser = AppUser & { provider: string | null };

const isDemoEmail = (email: string | null) =>
  !!email && !!process.env.DEMO_EMAIL && email.toLowerCase() === process.env.DEMO_EMAIL.toLowerCase();

// The signed-in user, or null. With Supabase the session is checked with
// getClaims() (verified), never getSession().
export async function currentUser(): Promise<SessionUser | null> {
  const mode = authMode();
  if (mode === "local") return { ...LOCAL_USER, provider: null };
  if (mode === "test") {
    const u = testUser((await cookies()).get(TEST_COOKIE)?.value);
    return u && { ...u, provider: u.id === "local" ? null : "email" };
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  const email = typeof claims.email === "string" ? claims.email : null;
  const meta = claims.app_metadata as { provider?: unknown } | undefined;
  return {
    id: claims.sub,
    email,
    isDemo: isDemoEmail(email),
    provider: typeof meta?.provider === "string" ? meta.provider : null,
  };
}

// For API routes: the user, or a 401 response to return as it is.
export async function requireUser(): Promise<SessionUser | Response> {
  const user = await currentUser();
  return user ?? Response.json({ code: "signed_out", error: "Sign in first." }, { status: 401 });
}
