"use client";

import { useState } from "react";
import { useSession } from "@/lib/session";
import { signOut } from "@/lib/signOut";
import { hydrate } from "@/lib/store";
import { useT } from "./useT";

const btn = "pressable rounded-full px-4 py-1.5 text-subhead";

// Settings → Account: who is signed in, download my data, and delete the
// account (or, for the shared demo account, reset its data instead).
export default function AccountSettings() {
  const session = useSession();
  const { t, lang } = useT();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (session.status !== "ready") return null;
  const user = session.user;

  if (!user || user.id === "local" || session.mode === "local") {
    return <p className="mt-1 text-subhead text-label-2">{t.account.localText}</p>;
  }
  const word = t.account.deleteWord;
  const method = user.provider === "google" ? "Google" : user.provider === "email" ? "email" : null;

  async function remove() {
    setBusy(true);
    setNote(null);
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm }),
    }).catch(() => null);
    if (res?.ok) await signOut("/login?deleted=1");
    else {
      setBusy(false);
      setNote(t.account.deleteFailed);
    }
  }

  async function resetDemo() {
    setBusy(true);
    const res = await fetch("/api/account/demo-reset", { method: "POST" }).catch(() => null);
    if (res?.ok) await hydrate().catch(() => {});
    setBusy(false);
    setNote(res?.ok ? t.account.demoResetDone : t.account.deleteFailed);
  }

  return (
    <div className="mt-2 flex flex-col gap-4">
      <p className="text-subhead">
        {t.account.signedInAs(user.isDemo ? t.account.demoUser : (user.email ?? ""))}
        {method && !user.isDemo && <span className="text-label-2"> {t.account.via(method)}</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        <a href="/api/account/export" download className={`${btn} bg-fill hover:bg-fill-2`}>
          {t.account.export}
        </a>
        <button onClick={() => signOut()} className={`${btn} bg-fill hover:bg-fill-2`}>
          {t.account.signOut}
        </button>
      </div>
      <p className="text-footnote text-label-2">{t.account.exportText}</p>

      {user.isDemo ? (
        <div className="border-t border-sep/70 pt-4">
          <button onClick={resetDemo} disabled={busy} className={`${btn} bg-fill hover:bg-fill-2 disabled:opacity-50`}>
            {t.account.demoReset}
          </button>
          <p className="mt-2 text-footnote text-label-2">{t.account.demoResetText}</p>
        </div>
      ) : (
        <div className="border-t border-sep/70 pt-4">
          {confirm === null ? (
            <>
              <button onClick={() => setConfirm("")} className={`${btn} text-danger ring-1 ring-danger/40 hover:bg-danger-soft`}>
                {t.account.delete}
              </button>
              <p className="mt-2 text-footnote text-label-2">{t.account.deleteText}</p>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (confirm === word) remove();
              }}
              className="flex flex-col gap-2"
            >
              <p className="text-subhead">{t.account.deleteText}</p>
              <label className="text-footnote text-label-2" htmlFor="delete-confirm">
                {t.account.deleteConfirm(word)}
              </label>
              <input
                id="delete-confirm"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off"
                lang={lang}
                className="w-48 rounded-[10px] bg-fill px-3 py-2 outline-none focus:ring-2 focus:ring-tint/40"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={confirm !== word || busy}
                  className={`${btn} bg-danger font-medium text-white hover:brightness-110 disabled:opacity-40`}
                >
                  {busy ? t.account.deleting : t.account.deleteNow}
                </button>
                <button type="button" onClick={() => setConfirm(null)} className={`${btn} bg-fill hover:bg-fill-2`}>
                  {t.account.cancel}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      {note && (
        <p role="status" className="text-footnote text-label-2">
          {note}
        </p>
      )}
    </div>
  );
}
