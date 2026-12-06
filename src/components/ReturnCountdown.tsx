"use client";

// F11: "N more days to send it back" for an online order (14-day withdrawal,
// see returnWindow in src/lib/claim.ts), green, then yellow, then red, then
// "expired" for a week. The item page shows the end date and the Árukereső
// link (a link only, nothing is fetched) next to it.

import { returnWindow, type ReturnLevel } from "@/lib/claim";
import { todayIso } from "@/lib/spending";
import { fmtDate } from "@/lib/i18n";
import { useT } from "./useT";

const tones: Record<ReturnLevel, string> = {
  ok: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100",
  soon: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100",
  urgent: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200",
  expired: "bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400",
};

// compact: a short form on phones, for list rows.
export function ReturnChip({
  deliveredOn,
  today,
  compact,
}: {
  deliveredOn?: string | null;
  today?: string;
  compact?: boolean;
}) {
  const { t, lang } = useT();
  const w = returnWindow(deliveredOn, today ?? todayIso());
  if (!w) return null;
  const long = w.level === "expired" ? t.returnWindow.expired : t.returnWindow.left(w.daysLeft);
  return (
    <span
      title={long}
      data-testid="return-countdown"
      data-level={w.level}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[w.level]}`}
    >
      <span aria-hidden>↩</span>
      {compact ? (
        <>
          <span className="sm:hidden">
            {w.level === "expired" ? t.returnWindow.expiredShort : t.returnWindow.leftShort(w.daysLeft)}
          </span>
          <span className="hidden sm:inline">{long}</span>
        </>
      ) : (
        <>
          {long}
          {w.level !== "expired" && ` · ${fmtDate(w.ends, lang)}`}
        </>
      )}
    </span>
  );
}
