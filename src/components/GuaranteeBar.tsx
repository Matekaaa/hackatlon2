"use client";

import { fmtDate } from "@/lib/i18n";
import { warrantyStage } from "@/lib/warranty";
import { useT } from "./useT";

// How much of the guarantee has passed, from the purchase date to its end.
// Hidden on small screens, where the end date alone is shown.

const DAY = 86_400_000;

export default function GuaranteeBar({
  from,
  to,
  today,
}: {
  from: string; // purchase date, YYYY-MM-DD
  to: string; // guarantee end, YYYY-MM-DD
  today: string; // YYYY-MM-DD
}) {
  const { t, lang } = useT();
  const start = Date.parse(from);
  const end = Date.parse(to);
  const now = Date.parse(today);
  if ([start, end, now].some(Number.isNaN) || end <= start) return null;
  const share = Math.min(1, Math.max(0, (now - start) / (end - start)));
  const daysLeft = Math.ceil((end - now) / DAY);
  const left =
    daysLeft <= 0
      ? t.guarantee.barExpired
      : daysLeft < 60
        ? t.guarantee.daysLeft(daysLeft)
        : t.guarantee.monthsLeft(Math.round(daysLeft / 30.44));
  const stage = warrantyStage(from, to, today);
  const color =
    stage === "soon" || stage === "expired"
      ? "bg-red-500"
      : stage === "half"
        ? "bg-warn-soft0"
        : "bg-emerald-500";

  return (
    <div className="mt-1 hidden items-center gap-2 text-xs text-label-2 sm:flex">
      <span className="tabular-nums">{fmtDate(from, lang)}</span>
      <div
        role="progressbar"
        aria-label={t.guarantee.barLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
        title={t.guarantee.barTitle(Math.round(share * 100), left)}
        className="h-2.5 w-48 overflow-hidden rounded-full border border-label-3 bg-fill p-px"
      >
        <div className={`h-full rounded-full ${color}`} style={{ width: `${share * 100}%` }} />
      </div>
      <span className="tabular-nums">{fmtDate(to, lang)}</span>
      <span>{left}</span>
    </div>
  );
}
