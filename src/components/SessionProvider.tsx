"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loadSession, setSession, useSession } from "@/lib/session";
import {
  clearLegacyData,
  hydrate,
  legacyData,
  setStoreUser,
  useHydrated,
} from "@/lib/store";
import { useSyncFailing } from "@/lib/sync";
import { useT } from "./useT";

// Loads who is signed in, points the browser stores at that user, and loads
// their receipts and settings from the server. Also shows the shared demo
// account's banner, the one-time "move this browser's data" card, and a calm
// notice while a change could not be saved yet.
export default function SessionProvider() {
  const session = useSession();
  const hydrated = useHydrated();
  const [legacy, setLegacy] = useState<ReturnType<typeof legacyData>>(null);
  const pathname = usePathname();
  // Signing in ends in a client-side move away from /login, so the session
  // is read again whenever nobody was signed in and the page changes.
  const signedOut = session.status === "ready" && !session.user;
  const reload = signedOut && !pathname.startsWith("/login") ? pathname : "";
  const started = useRef(false);

  useEffect(() => {
    if (started.current && !reload) return;
    started.current = true;
    let live = true;
    let tries = 0;
    const start = async () => {
      try {
        const s = await loadSession();
        if (!live || s.status !== "ready") return;
        setStoreUser(s.user?.id ?? null, s.mode);
        setSession(s);
        if (!s.user) return;
        for (let i = 0; i < 4 && live; i++) {
          try {
            await hydrate();
            break;
          } catch {
            await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
          }
        }
        if (!live) return;
        const old = legacyData();
        const dismissed = sessionStorage.getItem("afterbuy-move-later") === "1";
        if (old && !dismissed) setLegacy(old);
      } catch {
        if (live && tries++ < 3) setTimeout(start, 1000 * tries);
      }
    };
    start();
    return () => {
      live = false;
    };
  }, [reload]);

  const user = session.status === "ready" ? session.user : null;
  return (
    <>
      {user?.isDemo && <DemoBanner />}
      {legacy && user && hydrated && (
        <MoveCard legacy={legacy} demo={user.isDemo} onDone={() => setLegacy(null)} />
      )}
      <SyncNotice />
    </>
  );
}

function DemoBanner() {
  const { t } = useT();
  return (
    <div data-testid="demo-banner" className="bg-warn-soft">
      <p className="mx-auto max-w-5xl px-5 py-2.5 text-footnote text-label md:px-6">
        {t.account.demoBanner}{" "}
        <Link href="/login?signup=1" className="font-medium text-tint underline-offset-4 hover:underline">
          {t.account.demoBannerCta}
        </Link>
      </p>
    </div>
  );
}

function MoveCard({
  legacy,
  demo,
  onDone,
}: {
  legacy: NonNullable<ReturnType<typeof legacyData>>;
  demo: boolean;
  onDone: () => void;
}) {
  const { t } = useT();
  const [state, setState] = useState<"idle" | "moving" | "failed" | { added: number; skipped: number }>("idle");
  const n = legacy.receipts.length;

  async function move() {
    setState("moving");
    try {
      const res = await fetch("/api/account/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(legacy),
      });
      if (!res.ok) throw new Error();
      const body = (await res.json()) as { added: number; skipped: number };
      clearLegacyData();
      await hydrate();
      setState(body);
    } catch {
      setState("failed");
    }
  }

  const btn = "pressable rounded-full px-4 py-1.5 text-subhead font-medium";
  return (
    <div className="mx-auto max-w-5xl px-5 pt-5 md:px-6">
      <section
        data-testid="move-card"
        aria-label={t.move.title}
        className="rounded-[18px] bg-cell p-5 shadow-card"
      >
        <h2 className="text-headline">{t.move.title}</h2>
        {typeof state === "object" ? (
          <>
            <p className="mt-1 text-subhead text-label-2">{t.move.done(state.added, state.skipped)}</p>
            <button onClick={onDone} className={`${btn} mt-3 bg-fill hover:bg-fill-2`}>
              OK
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-subhead text-label-2">
              {demo ? t.move.demoText(n) : n > 0 ? t.move.text(n) : t.move.textSettings}
            </p>
            {!demo && n > 0 && <p className="mt-1 text-footnote text-label-3">{t.move.small}</p>}
            {state === "failed" && <p className="mt-2 text-footnote text-danger">{t.move.failed}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {!demo && (
                <button
                  onClick={move}
                  disabled={state === "moving"}
                  className={`${btn} bg-tint text-white hover:brightness-110 disabled:opacity-50 dark:text-black`}
                >
                  {state === "moving" ? t.move.moving : t.move.move}
                </button>
              )}
              {!demo && (
                <button
                  onClick={() => {
                    sessionStorage.setItem("afterbuy-move-later", "1");
                    onDone();
                  }}
                  className={`${btn} bg-fill hover:bg-fill-2`}
                >
                  {t.move.notNow}
                </button>
              )}
              <button
                onClick={() => {
                  clearLegacyData();
                  onDone();
                }}
                className={`${btn} text-danger hover:bg-danger-soft`}
              >
                {t.move.delete}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function SyncNotice() {
  const failing = useSyncFailing();
  const { t } = useT();
  if (!failing) return null;
  return (
    <div
      role="status"
      className="material-bar fixed bottom-[calc(1rem+var(--tabbar))] left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-footnote text-label shadow-pass"
    >
      {t.sync.notSaved}
    </div>
  );
}
