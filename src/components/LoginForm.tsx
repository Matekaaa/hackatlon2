"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import {
  signIn,
  signInDemo,
  signInWithGoogle,
  signUp,
  type LoginError,
  type LoginState,
} from "@/app/login/actions";
import type { AuthMode } from "@/lib/server/authMode";
import { safeNext } from "@/lib/safeNext";
import LanguagePicker from "./LanguagePicker";
import { useT } from "./useT";

const input =
  "w-full rounded-[12px] bg-cell px-4 py-3 text-body shadow-card outline-none placeholder:text-label-3 focus:ring-2 focus:ring-tint/40";
const primary =
  "pressable flex min-h-12 w-full items-center justify-center rounded-full bg-tint px-6 text-body font-medium text-white hover:brightness-110 disabled:opacity-50 dark:text-black";
const secondary =
  "pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cell px-6 text-body font-medium text-label shadow-card hover:bg-fill disabled:opacity-50";

export default function LoginForm({ mode, demo }: { mode: AuthMode; demo: boolean }) {
  const { t } = useT();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [creating, setCreating] = useState(params.get("signup") === "1");
  const [inState, inAction, inPending] = useActionState<LoginState, FormData>(signIn, null);
  const [upState, upAction, upPending] = useActionState<LoginState, FormData>(signUp, null);
  const [demoState, demoAction, demoPending] = useActionState<LoginState>(signInDemo, null);
  const urlError = params.get("error") === "google" ? ("google" as const) : null;
  const error: LoginError | null =
    (creating ? upState?.error : inState?.error) ?? demoState?.error ?? urlError ?? null;
  const deleted = params.get("deleted") === "1";

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-4">
      <header className="flex flex-col gap-2">
        <h1 className="text-large-title">{t.login.title}</h1>
        {mode !== "local" && <p className="text-subhead text-label-2">{t.login.intro}</p>}
      </header>

      {deleted && (
        <p role="status" className="rounded-[14px] bg-cell p-4 text-subhead shadow-card">
          {t.login.deleted}
        </p>
      )}

      {mode === "local" ? (
        <section className="flex flex-col gap-4">
          <p className="rounded-[14px] bg-cell p-4 text-subhead text-label-2 shadow-card">{t.login.localOff}</p>
          <Link href="/" className={primary}>
            {t.login.openApp}
          </Link>
        </section>
      ) : (
        <>
          {demo && (
            <form action={demoAction} className="flex flex-col gap-2">
              <button type="submit" disabled={demoPending} className={primary}>
                {t.login.demo}
              </button>
              <p className="text-center text-footnote text-label-2">{t.login.demoHint}</p>
            </form>
          )}

          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <button type="submit" className={demo ? secondary : primary}>
              <GoogleMark />
              {t.login.google}
            </button>
          </form>

          <div className="flex items-center gap-3 text-footnote text-label-3">
            <span className="h-px flex-1 bg-sep" />
            {t.login.or}
            <span className="h-px flex-1 bg-sep" />
          </div>

          <form
            action={creating ? upAction : inAction}
            className="flex flex-col gap-3"
            aria-label={creating ? t.login.createAccount : t.login.signIn}
          >
            <input type="hidden" name="next" value={next} />
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder={t.login.email}
              aria-label={t.login.email}
              className={input}
            />
            <input
              name="password"
              type="password"
              required
              minLength={creating ? 8 : undefined}
              autoComplete={creating ? "new-password" : "current-password"}
              placeholder={creating ? `${t.login.password} (${t.login.passwordHint.toLowerCase()})` : t.login.password}
              aria-label={t.login.password}
              className={input}
            />
            {error && (
              <p role="alert" className="text-footnote text-danger">
                {t.login.errors[error]}
              </p>
            )}
            <button type="submit" disabled={inPending || upPending} className={secondary}>
              {creating ? t.login.createAccount : t.login.signIn}
            </button>
          </form>

          <p className="text-center text-subhead text-label-2">
            {creating ? t.login.haveAccount : t.login.newHere}{" "}
            <button
              type="button"
              onClick={() => setCreating((c) => !c)}
              className="font-medium text-tint underline-offset-4 hover:underline"
            >
              {creating ? t.login.signIn : t.login.createAccount}
            </button>
          </p>
        </>
      )}

      <p className="text-center text-footnote text-label-2">
        {t.login.privacyLine}{" "}
        <Link href="/privacy" className="text-tint underline-offset-4 hover:underline">
          {t.login.privacy}
        </Link>
      </p>
      <div className="flex justify-center">
        <LanguagePicker />
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2-1.9 3.3-4.7 3.3-8.1" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4" />
    </svg>
  );
}
