"use client";

import Link from "next/link";
import { returnWindow, type ReturnLevel } from "@/lib/claim";
import { fmtDate, itemName } from "@/lib/i18n";
import { PAGE_SPECS } from "@/lib/pagination";
import { itemHref, todayIso, type Item } from "@/lib/spending";
import Pagination from "./Pagination";
import { ReturnChip } from "./ReturnCountdown";
import { usePagination } from "./usePagination";
import { useT } from "./useT";

const DAY = 86_400_000;
const barColor: Record<ReturnLevel, string> = {
  ok: "bg-emerald-500",
  soon: "bg-amber-500",
  urgent: "bg-red-500",
  expired: "bg-red-500",
};

// The Warranties page, between the claim help and the categories: online
// orders whose 14-day return period is still open, soonest first, two or
// three at a time. Nothing shows when there are none.
export default function ReturnsSoon({ items }: { items: Item[] }) {
  const { t, lang } = useT();
  const today = todayIso();
  const open = items
    .map((item) => ({ item, w: item.guaranteeEnds ? returnWindow(item.deliveredOn || item.receiptDeliveredOn, today) : null }))
    .filter((x): x is { item: Item; w: NonNullable<typeof x.w> } => x.w != null && x.w.level !== "expired")
    .sort((a, b) => a.w.daysLeft - b.w.daysLeft);
  const p = usePagination(open.length, PAGE_SPECS.returnsSoon, "returns-soon");
  if (open.length === 0) return null;

  return (
    <section id="returns-soon" aria-labelledby="returns-soon-title" className="scroll-mt-20 rounded-[18px] bg-cell p-5 shadow-card">
      <h2 id="returns-soon-title" className="text-title-2">
        {t.returnWindow.soonTitle}
      </h2>
      <p className="mt-0.5 text-sm text-label-2">{t.returnWindow.soonNote}</p>
      <ul className="mt-3 divide-y divide-sep/70">
        {p.slice(open).map(({ item, w }) => {
          const from = item.deliveredOn || item.receiptDeliveredOn!;
          const share = Math.min(1, Math.max(0, (Date.parse(today) - Date.parse(from)) / (Date.parse(w.ends) - Date.parse(from) + DAY)));
          return (
            <li key={`${item.receiptId}#${item.index}`}>
              <Link
                href={itemHref(item.category, item.receiptId!, item.index!)}
                data-testid="return-soon-item"
                className="-mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-3 transition-colors hover:bg-fill/60"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{itemName(item, lang)}</span>
                  <ReturnChip deliveredOn={from} today={today} compact />
                </span>
                <span className="text-sm text-label-2">{t.returnWindow.by(fmtDate(w.ends, lang))}</span>
                {/* The same bar as a guarantee's: from delivery to the last day to send it back. */}
                <span className="flex items-center gap-2 text-xs text-label-2">
                  <span className="whitespace-nowrap tabular-nums">{fmtDate(from, lang)}</span>
                  <span
                    role="progressbar"
                    aria-label={t.returnWindow.barLabel}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(share * 100)}
                    className="h-2.5 min-w-0 flex-1 overflow-hidden sm:max-w-48 rounded-full border border-label-3 bg-fill p-px"
                  >
                    <span className={`block h-full rounded-full ${barColor[w.level]}`} style={{ width: `${share * 100}%` }} />
                  </span>
                  <span className="whitespace-nowrap tabular-nums">{fmtDate(w.ends, lang)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Pagination p={p} />
    </section>
  );
}
