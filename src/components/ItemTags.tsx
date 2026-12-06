"use client";

// The tags every item shows, in one look and one order (Recalled, Guarantee,
// Return window) on lists, search and category results (`compact`) and on the
// item page banner (detailed: the same tags with their end dates).

import { fmtDate } from "@/lib/i18n";
import type { WarrantyStage } from "@/lib/warranty";
import { guaranteeLeft } from "./guaranteeLeft";
import { useT } from "./useT";

export const tagBase = "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap";

export function RecallTag() {
  const { t } = useT();
  return (
    <span title={t.recalls.markTitle} data-testid="recall-mark" className={`${tagBase} bg-danger-soft text-danger`}>
      {t.recalls.markTag}
    </span>
  );
}

// "Garancia · Még 14 nap", amber under a month, red once over. Compact drops
// the word "Garancia" on phones; detailed adds the end date.
export function GuaranteeTag({
  stage,
  ends,
  today,
  compact,
  testId,
}: {
  stage: WarrantyStage;
  ends: string;
  today: string;
  compact?: boolean;
  testId?: string;
}) {
  const { t, lang } = useT();
  const tone =
    stage === "expired" ? "bg-danger-soft text-danger" : stage === "soon" ? "bg-warn-soft text-warn" : "bg-fill text-label";
  const prefix = `${t.twin.guaranteeTitle} · `;
  return (
    <span data-testid={testId} className={`${tagBase} ${tone}`}>
      {compact ? <span className="hidden sm:inline">{prefix}</span> : prefix}
      {guaranteeLeft(t, ends, today)}
      {!compact && ` · ${fmtDate(ends, lang)}`}
    </span>
  );
}
