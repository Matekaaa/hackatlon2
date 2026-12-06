"use client";

import { fmtDate } from "@/lib/i18n";
import { warrantyStage } from "@/lib/warranty";
import { useT } from "./useT";
import { guaranteeLeft } from "./guaranteeLeft";

// How much of the guarantee has passed, from the purchase date to its end.
// Hidden on small screens, where the end date alone is shown.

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
  const left = guaranteeLeft(t, to, today);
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
