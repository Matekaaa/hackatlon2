"use client";

import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { yearly } from "@/lib/savings/report";
import type { ParsedReceipt } from "@/lib/receipt";
import { useReceipts } from "@/lib/store";
import { todayIso } from "@/lib/spending";
import { itemName } from "@/lib/i18n";

export type SavingsStatus = "running" | "no_data" | "failed";

// The savings check of one receipt (PRD F5): the one other retailer that
// would make the whole basket cheapest, what it would save, and a yearly
// figure, and the items that are cheaper there ("389 Ft → 315 Ft").
export default function SavingsReport({
  receipt,
  id,
  status,
}: {
  receipt: ParsedReceipt;
  id: string | null; // saved id, to leave this receipt out of the yearly sum
  status?: SavingsStatus;
}) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const local = useReceipts();
  const r = receipt.savings;
  const box =
    "rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/40";
  const note = "rounded-lg bg-stone-100 p-3 text-xs text-stone-700 dark:bg-stone-800 dark:text-stone-300";

  if (status === "running")
    return <p data-testid="savings-status" className={`${note} animate-pulse`}>💸 {t.savings.checking}</p>;
  if (status === "no_data")
    return <p data-testid="savings-status" className={note}>💸 {t.savings.empty.noData}</p>;
  if (status === "failed")
    return <p data-testid="savings-status" className={note}>💸 {t.savings.empty.failed}</p>;
  if (!r) return null;

  const best = r.state === "ok" ? r.best : null;
  const others = local
    .filter((x) => x.id !== id && x.priceCheck && x.currency === "HUF")
    .map((x) => ({ date: x.date, overpaid: x.priceCheck!.overpaid }));
  const year = best
    ? yearly({ date: receipt.date, overpaid: best.saving }, others, todayIso())
    : null;

  return (
    <section data-testid="savings" aria-label={t.savings.title} className={box}>
      <h4 className="font-semibold">💸 {t.savings.title}</h4>
      {best ? (
        <>
          <p data-testid="savings-big" className="mt-2 text-xl font-bold">
            {t.savings.headline(best.chain, fmt(best.saving))}
          </p>
          <p data-testid="savings-basis" className="mt-1 text-xs text-stone-600 dark:text-stone-400">
            {t.savings.basis(Math.round(best.percent * 100), fmt(best.paid), fmt(best.cost), best.lines, best.of)}
          </p>
          {(() => {
            const cheaper = best.items.filter((it) => it.paid > it.cost).sort((a, b) => b.paid - b.cost - (a.paid - a.cost));
            const rest = best.items.length - cheaper.length;
            return (
              cheaper.length > 0 && (
                <div data-testid="savings-items" className="mt-3">
                  <p className="text-xs font-semibold">{t.savings.saveTitle(best.chain)}</p>
                  <ul className="mt-1 divide-y divide-emerald-100 text-sm dark:divide-emerald-900">
                    {cheaper.map((it) => {
                      const line = receipt.lines[it.index];
                      const similar = it.kind !== "same";
                      return (
                        <li
                          key={it.index}
                          data-testid="savings-item"
                          title={t.savings.arrowTitle(fmt(it.paid), fmt(it.cost), best.chain)}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 py-1.5"
                        >
                          <span className="min-w-0 truncate">{line ? itemName(line, lang) : it.rawName}</span>
                          <span data-testid="savings-arrow" className="text-right whitespace-nowrap tabular-nums">
                            <span className="text-stone-600 dark:text-stone-400">{fmt(it.paid)}</span>
                            <span aria-hidden className="mx-1.5 text-emerald-700 dark:text-emerald-400">→</span>
                            <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                              {similar && <span title={t.savings.similarMark}>≈ </span>}
                              {fmt(it.cost)}
                            </span>
                          </span>
                          <span className="min-w-0 truncate text-xs text-stone-500">
                            {similar && "≈ "}
                            {it.name}
                          </span>
                          <span className="text-right text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            {t.savings.saveRow(fmt(it.paid - it.cost))}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {rest > 0 && <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">{t.savings.saveDearer(rest)}</p>}
                </div>
              )
            );
          })()}
          <details data-testid="savings-how" className="mt-2 text-xs">
            <summary className="cursor-pointer font-medium">{t.savings.howTitle}</summary>
            <ul className="mt-1 divide-y divide-emerald-100 dark:divide-emerald-900">
              {best.items.map((it) => (
                <li key={it.index} className="py-1.5">
                  <span className="block font-mono text-stone-500">{it.rawName}</span>
                  <span className="block">
                    {it.kind === "same"
                      ? t.savings.howSame(it.name)
                      : it.kind === "equivalent"
                        ? t.savings.howEquivalent(it.name)
                        : t.savings.howWeb(it.name)}
                    {it.kind === "web" && it.url && (
                      <>
                        {" · "}
                        <a href={it.url} target="_blank" rel="noreferrer" className="underline">
                          {new URL(it.url).hostname.replace(/^www\./, "")}
                        </a>
                        {it.fetchedAt && ` · ${t.savings.webDate(it.fetchedAt.slice(0, 10))}`}
                      </>
                    )}
                  </span>
                  <span className="block text-stone-600 dark:text-stone-400">
                    {t.savings.howCost(fmt(it.paid), fmt(it.cost))}
                  </span>
                </li>
              ))}
            </ul>
            {best.webLines > 0 && <p className="mt-1 text-stone-600 dark:text-stone-400">{t.savings.webNote}</p>}
          </details>
          {year && (
            <p data-testid="savings-yearly" className="mt-2 font-medium">
              {year.basis === "own"
                ? t.savings.yearlyOwn(fmt(year.amount), year.receipts)
                : t.savings.yearlyWeekly(fmt(year.amount))}
            </p>
          )}
        </>
      ) : (
        <p data-testid="savings-empty" className="mt-2">
          {t.savings.empty[r.state as keyof typeof t.savings.empty]}
        </p>
      )}
      {r.thinChain && r.state !== "foreignCurrency" && (
        <p className="mt-2 text-xs text-stone-600 dark:text-stone-400">{t.savings.thin(r.thinChain)}</p>
      )}
      {r.staleDays > 0 && (
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          {t.savings.stale(r.dataDate ?? "", r.receiptDate)}
        </p>
      )}
      <p className="mt-3 text-[11px] text-stone-500">{t.savings.source(r.dataDate)}</p>
    </section>
  );
}
