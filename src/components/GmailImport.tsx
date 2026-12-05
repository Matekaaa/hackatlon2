"use client";

import { useEffect, useState } from "react";
import { useT } from "./useT";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { PAGE_SPECS } from "@/lib/pagination";
import { fmtDate } from "@/lib/i18n";
import { userKey } from "@/lib/store";
import {
  GmailError,
  connectGmail,
  disconnectGmail,
  emailFiles,
  IMPORTED_KEY,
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

// The matching emails. None is ticked at first: the user picks.
async function found(tok: string) {
  const emails = await searchReceiptEmails(tok);
  const seen = importedIds(userKey(IMPORTED_KEY));
  return { emails, seen, chosen: [] as string[] };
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
  const pg = usePagination(step.s === "list" ? step.emails.length : 0, PAGE_SPECS.gmail, "gmail-list");
  const [done, setDone] = useState<Set<string>>(() => importedIds(userKey(IMPORTED_KEY)));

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
      markImported(picked.map((e) => e.id), userKey(IMPORTED_KEY));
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
      className="relative rounded-[18px] bg-cell shadow-card p-5"
    >
      <button
        onClick={onClose}
        aria-label={g.close}
        title={g.close}
        className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full text-lg text-label-2 hover:bg-fill-2 hover:text-label"
      >
        ×
      </button>
      <h2 className="pr-10 text-lg font-semibold">{g.title}</h2>
      <p className="mt-1 pr-10 text-sm text-label-2">{g.privacy}</p>

      {clientId === undefined ? null : clientId === null ? (
        <p className="mt-4 rounded-lg bg-warn-soft p-3 text-sm text-label">
          {g.notSetUp}
        </p>
      ) : step.s === "idle" || step.s === "connecting" || step.s === "error" ? (
        <div className="mt-4 flex flex-col items-start gap-3">
          {step.s === "error" && (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
            >
              {g.errors[step.code]}
              {step.detail && ` (${step.detail})`}
            </p>
          )}
          <button
            onClick={connect}
            disabled={step.s === "connecting"}
            className="rounded-full pressable bg-tint px-5 py-2 text-sm font-medium text-white hover:brightness-110 dark:text-black disabled:opacity-40"
          >
            {step.s === "connecting" ? g.connecting : g.connect}
          </button>
        </div>
      ) : step.s === "searching" || step.s === "importing" ? (
        <p className="mt-4 animate-pulse text-sm text-label-2 dark:text-label-3">
          {step.s === "searching" ? g.searching : g.importing}
        </p>
      ) : (
        <>
          {step.emails.length === 0 ? (
            <p className="mt-4 text-sm text-label-2">{g.none}</p>
          ) : (
            <>
              <p className="mt-4 text-sm font-medium">{g.found(step.emails.length, max)}</p>
              <ul id="gmail-list" className="mt-2 scroll-mt-20 divide-y divide-sep/70">
                {pg.slice(step.emails).map((e) => {
                  const on = chosen.includes(e.id);
                  return (
                    <li key={e.id}>
                      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggle(e.id)}
                          disabled={!on && chosen.length >= max}
                          className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <span className="font-medium break-words">{e.subject}</span>
                            <span className="text-xs whitespace-nowrap text-label-2">
                              {e.date && fmtDate(e.date.slice(0, 10), lang)}
                            </span>
                          </span>
                          <span className="block truncate text-xs text-label-2">
                            {e.from}
                            {" · "}
                            {e.pdfs.length > 0 ? `${g.pdf(e.pdfs.length)}` : `${g.body}`}
                            {done.has(e.id) && ` · ${g.imported}`}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <Pagination p={pg} bare />
            </>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={() => importChosen(step.emails)}
              disabled={chosen.length === 0}
              className="rounded-full pressable bg-tint px-5 py-2 text-sm font-medium text-white hover:brightness-110 dark:text-black disabled:opacity-40"
            >
              {g.read(chosen.length)}
            </button>
            <button
              onClick={search}
              className="text-sm text-tint hover:underline"
            >
              {g.refresh}
            </button>
            <button
              onClick={disconnect}
              className="text-sm text-label-2 hover:underline"
            >
              {g.disconnect}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
