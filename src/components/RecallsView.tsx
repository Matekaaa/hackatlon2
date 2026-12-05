"use client";

import Link from "next/link";
import { fmtDate, itemName } from "@/lib/i18n";
import { itemHref } from "@/lib/spending";
import EmptyActions from "./EmptyActions";
import { PAGE_SPECS } from "@/lib/pagination";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { useRecalls } from "./useRecalls";
import { useT } from "./useT";

const card = "rounded-[18px] bg-cell shadow-card p-5";

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="grid gap-1 sm:grid-cols-[9rem_1fr]">
      <dt className="text-label-2">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function RecallsView() {
  const r = useRecalls();
  const { t, lang } = useT();
  const pg = usePagination(r.hits.length, PAGE_SPECS.recalls, "recall-list");
  const when = r.info?.fetchedAt
    ? new Date(r.info.fetchedAt).toLocaleString(
        lang === "hu" ? "hu-HU" : "en-GB",
      )
    : "";

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-large-title">{t.recalls.title}</h1>
        <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">
          {t.recalls.intro}
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3 text-sm text-label-2">
        {r.info && (
          <span>{t.recalls.status(r.info.alerts, r.info.weeks, when)}</span>
        )}
        <span>{t.recalls.source}</span>
        {r.itemCount > 0 && (
          <button
            onClick={r.refresh}
            disabled={r.checking}
            className="pressable rounded-full bg-fill px-3 py-1 font-medium text-label hover:bg-fill-2 disabled:opacity-50"
          >
            {r.checking ? t.recalls.checking : `↻ ${t.recalls.checkNow}`}
          </button>
        )}
      </div>

      {r.error && <p className="text-danger">{t.recalls.failed}</p>}

      {r.itemCount === 0 ? (
        <div className={card}>
          <p>{t.recalls.empty}</p>
          <EmptyActions />
        </div>
      ) : r.hits.length === 0 && r.info ? (
        <p className={`${card} text-tint`}>{t.recalls.none(r.itemCount)}</p>
      ) : null}

      <div id="recall-list" className="flex scroll-mt-4 flex-col gap-5">
        {pg.slice(r.hits).map((h) => {
          const a = h.alert;
          const text = a[lang];
          return (
            <article
              key={`${h.key}|${a.id}`}
              data-testid="recall-hit"
              className="rounded-[18px] bg-cell p-5 shadow-card"
            >
              <div className="flex flex-wrap items-start gap-4">
                {a.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={a.image}
                    alt=""
                    width={96}
                    height={96}
                    onError={(e) => (e.currentTarget.style.display = "none")}
                    className="h-24 w-24 shrink-0 rounded-lg border border-sep object-contain"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-semibold">
                    <Link
                      href={itemHref(
                        h.item.category,
                        h.item.receiptId!,
                        h.item.index!,
                      )}
                      data-testid="recall-item-link"
                      className="hover:underline"
                    >
                      {itemName(h.item, lang)}
                    </Link>
                  </h2>
                  <p className="text-sm text-label-2">
                    {t.recalls.bought(
                      h.item.store ?? "",
                      fmtDate(h.item.date ?? "", lang),
                    )}
                  </p>
                  <p className="mt-2 inline-block rounded-full bg-danger-soft px-3 py-1 text-center text-sm font-medium text-danger">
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
                <p className="mt-3 text-sm text-amber-700">
                  {t.recalls.unsure}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  href={a.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pressable rounded-full bg-danger px-5 py-2 text-sm font-medium text-white hover:brightness-110"
                >
                  {t.recalls.official}
                </a>
                <button
                  onClick={() => r.dismiss(h)}
                  className="pressable rounded-full bg-fill px-5 py-2 text-sm font-medium hover:bg-fill-2"
                >
                  {t.recalls.dismiss}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <Pagination p={pg} />

      {r.hidden > 0 && (
        <p className="text-sm text-label-2">
          {t.recalls.hidden(r.hidden)} ·{" "}
          <button onClick={r.showHidden} className="underline">
            {t.recalls.showHidden}
          </button>
        </p>
      )}
    </div>
  );
}
