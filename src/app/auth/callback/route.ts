import { NextResponse } from "next/server";
import { safeNext } from "@/lib/safeNext";
import { authMode } from "@/lib/server/authMode";
import { supabaseServer } from "@/lib/server/supabaseServer";

// Google sign-in comes back here with a one-time code: swap it for a session,
// then go on to `next` (a same-origin path only, never another site).
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  if (authMode() !== "supabase" || !code) {
    return NextResponse.redirect(new URL("/login?error=google", url.origin));
  }
  const { error } = await (await supabaseServer()).auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL(`/login?error=google&next=${encodeURIComponent(next)}`, url.origin));
  return NextResponse.redirect(new URL(next, url.origin));
}
