"use client";

import { fmtDate, itemName } from "@/lib/i18n";
import { useRecalls } from "./useRecalls";
import { useT } from "./useT";

const card =
  "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="grid gap-1 sm:grid-cols-[9rem_1fr]">
      <dt className="text-stone-500">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function RecallsView() {
  const r = useRecalls();
  const { t, lang } = useT();
  const when = r.info?.fetchedAt
    ? new Date(r.info.fetchedAt).toLocaleString(lang === "hu" ? "hu-HU" : "en-GB")
    : "";

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">🚨 {t.recalls.title}</h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">{t.recalls.intro}</p>
      </header>

      <div className="flex flex-wrap items-center gap-3 text-sm text-stone-500">
        {r.info && <span>{t.recalls.status(r.info.alerts, r.info.weeks, when)}</span>}
        <span>{t.recalls.source}</span>
        {r.itemCount > 0 && (
          <button
            onClick={r.refresh}
            disabled={r.checking}
            className="rounded-full border border-stone-300 px-3 py-1 font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {r.checking ? t.recalls.checking : `↻ ${t.recalls.checkNow}`}
          </button>
        )}
      </div>

      {r.error && <p className="text-red-600">{t.recalls.failed}</p>}

      {r.itemCount === 0 ? (
        <p className={card}>{t.recalls.empty}</p>
      ) : r.hits.length === 0 && r.info ? (
        <p className={`${card} text-emerald-700 dark:text-emerald-400`}>
          ✅ {t.recalls.none(r.itemCount)}
        </p>
      ) : null}

      {r.hits.map((h) => {
        const a = h.alert;
        const text = a[lang];
        return (
          <article
            key={`${h.key}|${a.id}`}
            data-testid="recall-hit"
            className="rounded-2xl border-2 border-red-500 bg-white p-5 dark:bg-stone-900"
          >
            <div className="flex flex-wrap items-start gap-4">
              {a.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.image}
                  alt=""
                  onError={(e) => (e.currentTarget.style.display = "none")}
                  className="h-24 w-24 shrink-0 rounded-lg border border-stone-200 object-contain dark:border-stone-700"
                />
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold">{itemName(h.item, lang)}</h2>
                <p className="text-sm text-stone-500">
                  {t.recalls.bought(h.item.store ?? "", fmtDate(h.item.date ?? "", lang))}
                </p>
                <p className="mt-2 inline-block rounded-full bg-red-100 px-3 py-0.5 text-sm font-medium text-red-900 dark:bg-red-900/40 dark:text-red-100">
                  {text.level} · {t.recalls.reason[h.reason]}
                </p>
              </div>
            </div>

            <dl className="mt-4 flex flex-col gap-2 text-sm">
              <Row
                label={t.recalls.alertFor}
                value={`${[a.brand, a.name].filter(Boolean).join(" – ")} (${text.product}, ${a.id}, ${fmtDate(a.date, lang)})`}
              />
              <Row label={t.recalls.model} value={a.model} />
              <Row label={t.recalls.barcode} value={a.barcode} />
              <Row label={t.recalls.batch} value={a.batch} />
              <Row label={t.recalls.risk} value={text.risk} />
              <Row label={t.recalls.danger} value={text.danger} />
              <Row label={t.recalls.measures} value={text.measures} />
            </dl>

            {h.reason !== "barcode" && (
              <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">{t.recalls.unsure}</p>
            )}

            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-red-600 px-5 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                {t.recalls.official}
              </a>
              <button
                onClick={() => r.dismiss(h)}
                className="rounded-full border border-stone-300 px-5 py-2 text-sm font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
              >
                {t.recalls.dismiss}
              </button>
            </div>
          </article>
        );
      })}

      {r.hidden > 0 && (
        <p className="text-sm text-stone-500">
          {t.recalls.hidden(r.hidden)} ·{" "}
          <button onClick={r.showHidden} className="underline">
            {t.recalls.showHidden}
          </button>
        </p>
      )}
    </div>
  );
}
