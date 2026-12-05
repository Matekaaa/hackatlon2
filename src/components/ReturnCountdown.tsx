"use client";

// F11: "N more days to send it back" for an online order (14-day withdrawal,
// see returnWindow in src/lib/claim.ts), green, then yellow, then red, then
// "expired" for a week. The full form adds the end date and a link to
// Árukereső's search for the product (a link only, nothing is fetched).

import { arukeresoUrl, returnWindow, type ReturnLevel } from "@/lib/claim";
import { fmtDate } from "@/lib/i18n";
import { todayIso } from "@/lib/spending";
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
  const { t } = useT();
  const w = returnWindow(deliveredOn, today ?? todayIso());
  if (!w) return null;
  const long = w.level === "expired" ? t.returnWindow.expired : t.returnWindow.left(w.daysLeft);
  return (
    <span
      title={long}
      data-testid="return-countdown"
      data-level={w.level}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${tones[w.level]}`}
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
        long
      )}
    </span>
  );
}

export default function ReturnCountdown({
  deliveredOn,
  name,
}: {
  deliveredOn?: string | null;
  name: string;
}) {
  const { t, lang } = useT();
  const today = todayIso();
  const w = returnWindow(deliveredOn, today);
  if (!w) return null;
  return (
    <div data-testid="return-window" className="flex flex-col items-start gap-1.5">
      <ReturnChip deliveredOn={deliveredOn} today={today} />
      <span className="text-stone-500">
        {w.level === "expired"
          ? t.returnWindow.expiredText(fmtDate(w.ends, lang))
          : t.returnWindow.until(fmtDate(w.ends, lang))}
      </span>
      {w.level !== "expired" && (
        <a
          href={arukeresoUrl(name)}
          target="_blank"
          rel="noopener noreferrer"
          title={t.returnWindow.checkPriceTitle(name)}
          data-testid="arukereso-link"
          className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
        >
          {t.returnWindow.checkPrice} ↗
        </a>
      )}
    </div>
  );
}
