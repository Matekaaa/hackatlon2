"use client";

import { useEffect, useState } from "react";
import { useT } from "./useT";
import { fmtDate } from "@/lib/i18n";
import {
  GmailError,
  connectGmail,
  disconnectGmail,
  emailFiles,
  importedIds,
  markImported,
  searchReceiptEmails,
  type ReceiptEmail,
} from "@/lib/gmail";

// Idea #17: pick order / receipt emails from Gmail (read-only). Each picked
// email becomes files (its PDFs, or its text) for the normal reader.
type Step =
  | { s: "idle" }
  | { s: "connecting" }
  | { s: "searching" }
  | { s: "list"; emails: ReceiptEmail[] }
  | { s: "importing" }
  | { s: "error"; code: "denied" | "expired" | "failed"; detail?: string };

// The token lives only in this module (this tab), never in storage.
let token: string | null = null;
const MAX_PICK = 10;

// The matching emails; the ones not imported before are ticked.
async function found(tok: string) {
  const emails = await searchReceiptEmails(tok);
  const seen = importedIds();
  const chosen = emails.filter((e) => !seen.has(e.id)).slice(0, MAX_PICK).map((e) => e.id);
  return { emails, seen, chosen };
}

export default function GmailImport({
  onFiles,
  onClose,
}: {
  onFiles: (files: File[]) => void;
  onClose: () => void;
}) {
  const max = MAX_PICK; // same as the upload batch limit in Scanner
  const { t, lang } = useT();
  const g = t.gmail;
  const [clientId, setClientId] = useState<string | null | undefined>(undefined);
  // Reopening the panel in the same tab reuses the token and searches again.
  const [step, setStep] = useState<Step>(() => (token ? { s: "searching" } : { s: "idle" }));
  const [chosen, setChosen] = useState<string[]>([]);
  const [done, setDone] = useState<Set<string>>(() => importedIds());

  useEffect(() => {
    if (token) {
      found(token).then(
        (r) => {
          setDone(r.seen);
          setChosen(r.chosen);
          setStep({ s: "list", emails: r.emails });
        },
        () => {
          token = null;
          setStep({ s: "error", code: "expired" });
        },
      );
    }
    fetch("/api/gmail")
      .then((r) => r.json())
      .then((j: { clientId: string | null }) => setClientId(j.clientId))
      .catch(() => setClientId(null));
  }, []);

  const fail = (e: unknown) => {
    const detail = e instanceof Error ? e.message : String(e);
    if (e instanceof GmailError && e.status === 401) {
      token = null;
      setStep({ s: "error", code: "expired" });
    } else if (detail === "closed" || /access_denied|denied/i.test(detail)) {
      setStep({ s: "error", code: "denied" });
    } else setStep({ s: "error", code: "failed", detail });
  };

  async function search() {
    if (!token) return;
    setStep({ s: "searching" });
    try {
      const r = await found(token);
      setDone(r.seen);
      setChosen(r.chosen);
      setStep({ s: "list", emails: r.emails });
    } catch (e) {
      fail(e);
    }
  }

  async function connect() {
    if (!clientId) return;
    setStep({ s: "connecting" });
    try {
      token = await connectGmail(clientId);
      await search();
    } catch (e) {
      fail(e);
    }
  }

  async function importChosen(emails: ReceiptEmail[]) {
    if (!token) return;
    const picked = emails.filter((e) => chosen.includes(e.id));
    setStep({ s: "importing" });
    try {
      const files = (await Promise.all(picked.map((e) => emailFiles(token!, e)))).flat();
      markImported(picked.map((e) => e.id));
      onFiles(files);
      onClose();
    } catch (e) {
      fail(e);
    }
  }

  function disconnect() {
    if (token) void disconnectGmail(token);
    token = null;
    setStep({ s: "idle" });
  }

  const toggle = (id: string) =>
    setChosen((c) =>
      c.includes(id) ? c.filter((x) => x !== id) : c.length >= max ? c : [...c, id],
    );

  return (
    <section
      aria-label={g.title}
      className="relative rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
    >
      <button
        onClick={onClose}
        aria-label={g.close}
        title={g.close}
        className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full text-lg text-stone-500 hover:bg-stone-100 hover:text-stone-800 dark:hover:bg-stone-800 dark:hover:text-stone-200"
      >
        ×
      </button>
      <h2 className="pr-10 text-lg font-semibold">📧 {g.title}</h2>
      <p className="mt-1 pr-10 text-sm text-stone-500">{g.privacy}</p>

      {clientId === undefined ? null : clientId === null ? (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {g.notSetUp}
        </p>
      ) : step.s === "idle" || step.s === "connecting" || step.s === "error" ? (
        <div className="mt-4 flex flex-col items-start gap-3">
          {step.s === "error" && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
            >
              {g.errors[step.code]}
              {step.detail && ` (${step.detail})`}
            </p>
          )}
          <button
            onClick={connect}
            disabled={step.s === "connecting"}
            className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            {step.s === "connecting" ? g.connecting : g.connect}
          </button>
        </div>
      ) : step.s === "searching" || step.s === "importing" ? (
        <p className="mt-4 animate-pulse text-sm text-stone-600 dark:text-stone-400">
          {step.s === "searching" ? g.searching : g.importing}
        </p>
      ) : (
        <>
          {step.emails.length === 0 ? (
            <p className="mt-4 text-sm text-stone-500">{g.none}</p>
          ) : (
            <>
              <p className="mt-4 text-sm font-medium">{g.found(step.emails.length, max)}</p>
              <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-800">
                {step.emails.map((e) => {
                  const on = chosen.includes(e.id);
                  return (
                    <li key={e.id}>
                      <label className="flex cursor-pointer items-start gap-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggle(e.id)}
                          disabled={!on && chosen.length >= max}
                          className="mt-1 h-4 w-4 accent-emerald-600"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <span className="font-medium break-words">{e.subject}</span>
                            <span className="text-xs whitespace-nowrap text-stone-500">
                              {e.date && fmtDate(e.date.slice(0, 10), lang)}
                            </span>
                          </span>
                          <span className="block truncate text-xs text-stone-500">
                            {e.from}
                            {" · "}
                            {e.pdfs.length > 0 ? `📎 ${g.pdf(e.pdfs.length)}` : `✉️ ${g.body}`}
                            {done.has(e.id) && ` · ${g.imported}`}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={() => importChosen(step.emails)}
              disabled={chosen.length === 0}
              className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              {g.read(chosen.length)}
            </button>
            <button
              onClick={search}
              className="text-sm text-emerald-700 hover:underline dark:text-emerald-400"
            >
              {g.refresh}
            </button>
            <button
              onClick={disconnect}
              className="text-sm text-stone-500 hover:underline"
            >
              {g.disconnect}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
