"use client";

import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { bigNumber, yearly } from "@/lib/savings/report";
import type { LineSaving, SavingsReport as Report } from "@/lib/savings/types";
import type { ParsedReceipt } from "@/lib/receipt";
import { useReceipts } from "@/lib/store";
import { todayIso } from "@/lib/spending";

export type SavingsStatus = "running" | "no_data" | "failed";

// The savings check of one receipt (PRD F5): one big number, a yearly
// figure, how much of the receipt could be checked, and a reason per line.
export default function SavingsReport({
  receipt,
  id,
  status,
  showLines = false,
}: {
  receipt: ParsedReceipt;
  id: string | null; // saved id, to leave this receipt out of the yearly sum
  status?: SavingsStatus;
  showLines?: boolean;
}) {
  const { t } = useT();
  const { fmt } = useMoney();
  const local = useReceipts();
  const [swaps, setSwaps] = useState(false);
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

  const total = bigNumber(r, swaps);
  const others = local
    .filter((x) => x.id !== id && x.priceCheck && x.currency === "HUF")
    .map((x) => ({ date: x.date, overpaid: x.priceCheck!.overpaid }));
  const year = yearly({ date: receipt.date, overpaid: total }, others, todayIso());
  const empty = r.state !== "ok" && r.state !== "allCheapest" ? r.state : null;
  const checked = r.state === "ok" || r.state === "allCheapest";
  const showBig = r.state === "ok" || (swaps && r.swapSaving > 0);

  return (
    <section data-testid="savings" aria-label={t.savings.title} className={box}>
      <h4 className="font-semibold">💸 {t.savings.title}</h4>

      {empty && (
        <p data-testid="savings-empty" className="mt-2">{t.savings.empty[empty]}</p>
      )}
      {r.state === "allCheapest" && !showBig && (
        <p data-testid="savings-empty" className="mt-2">{t.savings.empty.allCheapest}</p>
      )}

      {showBig && (
        <>
          <p data-testid="savings-big" className="mt-2 text-2xl font-bold tabular-nums">
            {swaps ? t.savings.withSwaps(fmt(total)) : t.savings.overpaid(fmt(total))}
          </p>
          {r.overpaid > 0 && (
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              {t.savings.percentBase(r.compared, r.grocery, fmt(r.comparedPaid), Math.round(r.percent * 100))}
              {r.cheaperAt.length > 0 && ` ${t.savings.cheaperAt(r.cheaperAt.join(", "))}`}
            </p>
          )}
          <p data-testid="savings-yearly" className="mt-2 font-medium">
            {year.basis === "own"
              ? t.savings.yearlyOwn(fmt(year.amount), year.receipts)
              : t.savings.yearlyWeekly(fmt(year.amount))}
          </p>
        </>
      )}
      {checked && r.swapSaving > 0 && (
        <label className="mt-3 flex items-start gap-2 text-xs">
          <input
            data-testid="savings-swaps"
            type="checkbox"
            checked={swaps}
            onChange={(e) => setSwaps(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            <span className="font-medium">{t.savings.swapToggle}</span>
            <span className="block text-stone-600 dark:text-stone-400">
              {t.savings.swapHint(fmt(r.swapSaving))}
            </span>
          </span>
        </label>
      )}

      {r.grocery > 0 && (
        <p data-testid="savings-coverage" className="mt-3 text-xs text-stone-600 dark:text-stone-400">
          {t.savings.coverage(r.compared, r.grocery, r.notListed, r.unsure)}
        </p>
      )}
      {r.thinChain && r.state !== "foreignCurrency" && (
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">{t.savings.thin(r.thinChain)}</p>
      )}
      {r.staleDays > 0 && (
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          {t.savings.stale(r.dataDate ?? "", r.receiptDate)}
        </p>
      )}

      {showLines && r.lines.length > 0 && (
        <ul className="mt-3 divide-y divide-emerald-100 text-xs dark:divide-emerald-900">
          {r.lines.map((l) => (
            <li key={l.index} className="py-2">
              <span className="block font-medium">{receipt.lines[l.index]?.rawName ?? l.rawName}</span>
              <SavingsLine line={l} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-stone-500">{t.savings.source(r.dataDate)}</p>
    </section>
  );
}

// The reason under one grocery line, and its cheaper swaps.
export function SavingsLine({ line }: { line: LineSaving | undefined }) {
  const { t } = useT();
  const { fmt } = useMoney();
  if (!line) return null;
  const re = t.savings.reason;
  let text: string;
  if (line.status === "compared" && line.saving > 0 && line.cheapest)
    text = re.cheaper(line.cheapest.chain, fmt(line.cheapest.price), fmt(line.paid), line.cheapest.byUnit);
  else if (line.status === "compared") text = line.goodPrice ? re.goodPrice : re.cheapestAlready;
  else if (line.status === "single") text = re.onlyAt(line.onlyAt ?? "");
  else if (line.status === "unsure") text = re.unsure;
  else if (line.status === "noPrice") text = re.noPrice;
  else text = re.notListed;
  const good = line.status === "compared" && line.saving === 0;
  return (
    <span data-testid="savings-line" className="mt-0.5 block text-xs">
      <span className={line.saving > 0 ? "font-medium text-amber-800 dark:text-amber-300" : good ? "text-emerald-800 dark:text-emerald-300" : "text-stone-500"}>
        {text}
        {line.saving > 0 && ` · ${re.swapSave(fmt(line.saving))}`}
      </span>
      {line.swaps.length > 0 && (
        <details className="mt-0.5">
          <summary className="cursor-pointer text-stone-600 dark:text-stone-400">
            {re.swaps(line.swaps.length)}
          </summary>
          <ul className="mt-1 ml-3 list-disc">
            {line.swaps.map((s) => (
              <li key={s.ean}>
                {re.swap(s.name, s.chain, fmt(s.unitPrice), s.unit)} · {re.swapSave(fmt(s.saving))}
              </li>
            ))}
          </ul>
        </details>
      )}
    </span>
  );
}

export const lineReport = (r: Report | null | undefined, index: number, rawName: string) =>
  r?.lines.find((x) => x.index === index && x.rawName === rawName);
