"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safeNext";
import { authMode, TEST_COOKIE } from "@/lib/server/authMode";
import { confirmEmail, supabaseAdmin } from "@/lib/server/supabaseAdmin";
import { supabaseServer } from "@/lib/server/supabaseServer";

export type LoginError =
  | "wrong" | "exists" | "short" | "email" | "google" | "demo" | "confirm" | "busy" | "off" | "generic";
export type LoginState = { error: LoginError } | null;

const field = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function mapError(err: { code?: string; message: string }): LoginError {
  const code = err.code ?? "";
  if (code === "invalid_credentials") return "wrong";
  if (code === "user_already_exists" || code === "email_exists") return "exists";
  if (code === "weak_password") return "short";
  if (code === "email_not_confirmed") return "confirm";
  if (code === "validation_failed" || code === "email_address_invalid") return "email";
  if (code.startsWith("over_") && code.endsWith("_rate_limit")) return "busy";
  return "generic";
}

// Test servers only (AFTERBUY_TEST_AUTH=1): any email signs in as the test
// user named by its part before "@".
async function testSignIn(email: string, next: string): Promise<LoginState> {
  const name = email.split("@")[0].replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  if (!name) return { error: "email" };
  (await cookies()).set(TEST_COOKIE, name, { path: "/", sameSite: "lax", httpOnly: true });
  redirect(next);
}

export async function signIn(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = field(fd, "email");
  const password = String(fd.get("password") ?? "");
  const next = safeNext(field(fd, "next"));
  const mode = authMode();
  if (mode === "local") return { error: "off" };
  if (!email.includes("@")) return { error: "email" };
  if (mode === "test") return testSignIn(email, next);
  const sb = await supabaseServer();
  let { error } = await sb.auth.signInWithPassword({ email, password });
  // Signed up while email confirmation was still on: confirm now and retry.
  if (error?.code === "email_not_confirmed" && process.env.SUPABASE_SECRET_KEY && (await confirmEmail(email))) {
    ({ error } = await sb.auth.signInWithPassword({ email, password }));
  }
  if (error) return { error: mapError(error) };
  redirect(next);
}

export async function signUp(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = field(fd, "email");
  const password = String(fd.get("password") ?? "");
  const next = safeNext(field(fd, "next"));
  const mode = authMode();
  if (mode === "local") return { error: "off" };
  if (!email.includes("@")) return { error: "email" };
  if (password.length < 8) return { error: "short" };
  if (mode === "test") return testSignIn(email, next);
  const sb = await supabaseServer();
  if (process.env.SUPABASE_SECRET_KEY) {
    // Hackathon: no email verification. The account is created confirmed on
    // the server, so no email is sent (and Supabase's email limit never
    // applies), then signed in at once.
    const { error } = await supabaseAdmin().auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return { error: mapError(error) };
    const { error: e } = await sb.auth.signInWithPassword({ email, password });
    if (e) return { error: mapError(e) };
    redirect(next);
  }
  // Without the secret key: Supabase's own sign-up (sends an email when
  // "Confirm email" is on in the dashboard).
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) return { error: mapError(error) };
  // Supabase answers a sign-up for an existing email with a user that has no identities.
  if (data.user && data.user.identities?.length === 0) return { error: "exists" };
  if (!data.session) return { error: "confirm" };
  redirect(next);
}

export async function signInWithGoogle(fd: FormData) {
  const next = safeNext(field(fd, "next"));
  if (authMode() !== "supabase") redirect(`/login?error=google&next=${encodeURIComponent(next)}`);
  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const { data, error } = await (await supabaseServer()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect(`/login?error=google&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

// "Try the demo": the shared demo account, with the password from the server
// environment (never sent to the browser).
export async function signInDemo(): Promise<LoginState> {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (authMode() !== "supabase" || !email || !password) return { error: "demo" };
  const { error } = await (await supabaseServer()).auth.signInWithPassword({ email, password });
  if (error) return { error: "demo" };
  redirect("/");
}
