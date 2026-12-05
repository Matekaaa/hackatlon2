"use client";

import { useEffect, useState } from "react";
import type { Rates } from "@/lib/currency";
import { fmtDate, type Dict } from "@/lib/i18n";
import type { AppStatus } from "@/lib/status";
import { useT } from "./useT";

// The real-vs-mock screen (PRD "Real vs mocked", demo close): every part of
// the app in one of three groups, with what this server has switched on now.

type RowId = keyof Dict["honest"]["rows"];
type Group = "real" | "partial" | "mock";

const groups: { id: Group; rows: RowId[] }[] = [
  {
    id: "real",
    rows: ["scan", "classify", "arfigyelo", "match", "savings", "priceDrops", "recalls", "warranty", "claim", "calendar", "insurancePdf", "rates"],
  },
  { id: "partial", rows: ["gmail", "notifications", "arukereso", "webPrices", "storage"] },
  { id: "mock", rows: ["samples", "demoPrices", "recallSnapshot", "login", "insurer"] },
];

const badge: Record<Group, string> = {
  real: "bg-green-600/12 text-green-700 dark:text-green-400",
  partial: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  mock: "bg-fill text-label-2",
};

type Live = { text: string; ok: boolean };

function liveFor(id: RowId, s: AppStatus | null, rates: Rates | null, t: Dict, lang: "en" | "hu"): Live | null {
  const l = t.honest.live;
  if (id === "rates") {
    if (!rates) return null;
    return rates.source === "live"
      ? { text: l.ratesLive(fmtDate(rates.date, lang)), ok: true }
      : { text: l.ratesFallback, ok: false };
  }
  if (!s) return null;
  switch (id) {
    case "scan":
    case "classify":
      return s.geminiKeys > 0 ? { text: l.geminiOn(s.geminiKeys), ok: true } : { text: l.geminiOff, ok: false };
    case "match":
      return s.geminiKeys > 0 ? { text: l.matchOn, ok: true } : { text: l.matchOff, ok: false };
    case "arfigyelo":
    case "savings":
    case "priceDrops":
      return s.arfigyelo
        ? { text: l.arfOn(s.arfigyelo.fileDate ? fmtDate(s.arfigyelo.fileDate, lang) : "?", s.arfigyelo.rows), ok: true }
        : { text: l.arfOff, ok: false };
    case "recalls": {
      const r = s.recalls;
      const when = r.fetchedAt ? new Date(r.fetchedAt).toLocaleString(lang === "hu" ? "hu-HU" : "en-GB") : "";
      return {
        text: `${l.recalls[r.source]}. ${l.recallCount(r.alerts, r.weeks, when)}`,
        ok: r.source !== "snapshot",
      };
    }
    case "gmail":
      return s.gmail ? { text: l.gmailOn, ok: true } : { text: l.gmailOff, ok: false };
    case "webPrices":
      return s.webPrices ? { text: l.webOn, ok: true } : { text: l.webOff, ok: false };
    case "storage":
      return s.tmpStorage ? { text: l.tmpOn, ok: false } : { text: l.tmpOff, ok: true };
    default:
      return null;
  }
}

export default function RealVsMock() {
  const { t, lang } = useT();
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [rates, setRates] = useState<Rates | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/status")
      .then((r) => (r.ok ? (r.json() as Promise<AppStatus>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((s) => live && setStatus(s))
      .catch(() => live && setFailed(true));
    fetch("/api/rates")
      .then((r) => r.json() as Promise<Rates>)
      .then((r) => live && setRates(r))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-large-title">{t.honest.title}</h1>
        <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">{t.honest.intro}</p>
        {!status && !failed && <p className="mt-3 text-sm text-label-2">{t.honest.checking}</p>}
        {failed && <p className="mt-3 text-sm text-danger">{t.honest.failed}</p>}
      </header>

      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`honest-${g.id}`} data-testid={`honest-${g.id}`}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id={`honest-${g.id}`} className="text-2xl font-semibold tracking-[-0.015em]">
              <span className={`mr-2 inline-block rounded-full px-3 py-0.5 align-middle text-sm font-medium ${badge[g.id]}`}>
                {g.rows.length}
              </span>
              {t.honest.groups[g.id].title}
            </h2>
            <p className="text-sm text-label-2">{t.honest.groups[g.id].sub}</p>
          </div>
          <ul className="mt-3 flex flex-col divide-y divide-sep/70 rounded-[18px] bg-cell shadow-card">
            {g.rows.map((id) => {
              const row = t.honest.rows[id];
              const live = liveFor(id, status, rates, t, lang);
              return (
                <li key={id} data-testid={`honest-row-${id}`} className="px-5 py-4">
                  <h3 className="font-semibold">{row.name}</h3>
                  <p className="mt-1 text-sm text-label-2 dark:text-label-3">{row.note}</p>
                  {live && (
                    <p data-testid="honest-live" className="mt-2 flex items-start gap-2 text-sm">
                      <span
                        aria-hidden
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${live.ok ? "bg-green-500" : "bg-amber-500"}`}
                      />
                      <span>
                        <span className="font-medium">{t.honest.now}:</span> {live.text}
                      </span>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
