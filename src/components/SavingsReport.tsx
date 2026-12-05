"use client";

import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { yearly } from "@/lib/savings/report";
import type { ParsedReceipt } from "@/lib/receipt";
import { useReceipts } from "@/lib/store";
import { todayIso } from "@/lib/spending";

export type SavingsStatus = "running" | "no_data" | "failed";

// The savings check of one receipt (PRD F5): the one other retailer that
// would make the whole basket cheapest, what it would save, and a yearly
// figure. No per-item list.
export default function SavingsReport({
  receipt,
  id,
  status,
}: {
  receipt: ParsedReceipt;
  id: string | null; // saved id, to leave this receipt out of the yearly sum
  status?: SavingsStatus;
}) {
  const { t } = useT();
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
