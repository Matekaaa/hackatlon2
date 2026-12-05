import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm, { type LoginParams } from "@/components/LoginForm";
import { authMode } from "@/lib/server/authMode";
import { safeNext } from "@/lib/safeNext";

export const metadata: Metadata = {
  title: "Sign in to keep your receipts and warranties",
  description:
    "Sign in to AfterBuy or create an account: keep every receipt, see where your shop would have been cheaper, and track each warranty and return window.",
  alternates: { canonical: "/login" },
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// The sign-in page. Which options show depends on the server: the demo button
// only when DEMO_EMAIL and DEMO_PASSWORD are set (the password itself never
// reaches the browser), and nothing but a note when accounts are off.
//
// The Suspense fallback is the form itself with default settings, so it is in
// the page's first HTML and shows on a slow phone before any script runs. The
// query string (?next=, ?signup=1, ?deleted=1) is read at request time and
// streams in the same form with those settings.
export default function LoginPage({ searchParams }: { searchParams: Search }) {
  const mode = authMode();
  const demo = mode === "supabase" && Boolean(process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD);
  const defaults: LoginParams = { next: "/", signup: false, deleted: false };
  return (
    <Suspense fallback={<LoginForm mode={mode} demo={demo} params={defaults} />}>
      <WithParams searchParams={searchParams} mode={mode} demo={demo} />
    </Suspense>
  );
}

async function WithParams({ searchParams, mode, demo }: { searchParams: Search; mode: ReturnType<typeof authMode>; demo: boolean }) {
  const sp = await searchParams;
  const params: LoginParams = {
    next: safeNext(one(sp.next)),
    signup: one(sp.signup) === "1",
    deleted: one(sp.deleted) === "1",
  };
  return <LoginForm mode={mode} demo={demo} params={params} />;
}
