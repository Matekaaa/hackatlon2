"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { signIn, signInDemo, signUp, type LoginError, type LoginState } from "@/app/login/actions";
import type { AuthMode } from "@/lib/server/authMode";
import LanguagePicker from "./LanguagePicker";
import { useT } from "./useT";

const input =
  "w-full rounded-[12px] bg-fill px-4 py-3 text-body outline-none placeholder:text-label-3 focus-visible:ring-2 focus-visible:ring-tint";
const primary =
  "pressable flex min-h-12 w-full items-center justify-center rounded-full bg-tint px-6 text-body font-medium text-white hover:brightness-110 disabled:opacity-50 dark:text-black";
const secondary =
  "pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cell px-6 text-body font-medium text-label shadow-card hover:bg-fill disabled:opacity-50";

// Sign in or create an account with email and password, in one card with a
// two-way switch on top. The shared demo account sits below as a quick way in.
// The page reads the query string on the server and passes it in, so the
// form is in the first HTML (useSearchParams would leave it client-only).
export type LoginParams = { next: string; signup: boolean; deleted: boolean };

export default function LoginForm({ mode, demo, params }: { mode: AuthMode; demo: boolean; params: LoginParams }) {
  const { t } = useT();
  const { next } = params;
  const [creating, setCreating] = useState(params.signup);
  const [inState, inAction, inPending] = useActionState<LoginState, FormData>(signIn, null);
  const [upState, upAction, upPending] = useActionState<LoginState, FormData>(signUp, null);
  const [demoState, demoAction, demoPending] = useActionState<LoginState>(signInDemo, null);
  const error: LoginError | null = (creating ? upState?.error : inState?.error) ?? demoState?.error ?? null;
  const deleted = params.deleted;
  const id = useId();
  const pending = creating ? upPending : inPending;
  const label = creating ? t.login.createAccount : t.login.signIn;

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-4">
      <header className="flex flex-col gap-2 text-center">
        <h1 className="text-large-title">{t.login.title}</h1>
        {mode !== "local" && <p className="text-subhead text-balance text-label-2">{t.login.intro}</p>}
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
          <section className="flex flex-col gap-5 rounded-[20px] bg-cell p-5 shadow-card">
            <div role="group" aria-label={t.login.modeLabel} className="grid grid-cols-2 rounded-full bg-fill p-1">
              {[false, true].map((c) => (
                <button
                  key={String(c)}
                  type="button"
                  aria-pressed={creating === c}
                  onClick={() => setCreating(c)}
                  className={`min-h-10 rounded-full px-3 text-subhead font-medium transition-colors ${
                    creating === c ? "bg-cell text-label shadow-card" : "bg-transparent text-label-2 hover:text-label"
                  }`}
                >
                  {c ? t.login.createAccount : t.login.signIn}
                </button>
              ))}
            </div>

            <form action={creating ? upAction : inAction} className="flex flex-col gap-4" aria-label={label}>
              <input type="hidden" name="next" value={next} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-email`} className="text-footnote font-medium text-label-2">
                  {t.login.email}
                </label>
                <input
                  id={`${id}-email`}
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={t.login.emailPlaceholder}
                  className={input}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-password`} className="text-footnote font-medium text-label-2">
                  {t.login.password}
                </label>
                <input
                  id={`${id}-password`}
                  name="password"
                  type="password"
                  required
                  minLength={creating ? 8 : undefined}
                  autoComplete={creating ? "new-password" : "current-password"}
                  aria-describedby={creating ? `${id}-hint` : undefined}
                  className={input}
                />
                {creating && (
                  <p id={`${id}-hint`} className="text-footnote text-label-3">
                    {t.login.passwordHint}
                  </p>
                )}
              </div>
              {error && (
                <p role="alert" className="text-footnote text-danger">
                  {t.login.errors[error]}
                </p>
              )}
              <button type="submit" disabled={pending} className={primary}>
                {label}
              </button>
            </form>
          </section>

          {demo && (
            <form action={demoAction} className="flex flex-col gap-2">
              <div className="flex items-center gap-3 text-footnote text-label-3">
                <span className="h-px flex-1 bg-sep" />
                {t.login.justLooking}
                <span className="h-px flex-1 bg-sep" />
              </div>
              <button type="submit" disabled={demoPending} className={secondary}>
                {t.login.demo}
              </button>
              <p className="text-center text-footnote text-label-2">{t.login.demoHint}</p>
            </form>
          )}
        </>
      )}

      <p className="text-center text-footnote text-label-2">
        {/* Without accounts there is no "own account" to promise. */}
        {mode !== "local" && <>{t.login.privacyLine} </>}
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
