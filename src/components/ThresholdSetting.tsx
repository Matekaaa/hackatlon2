"use client";

import { useId, useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import {
  DEFAULT_AUTO_STAR_FT,
  DEFAULT_RECEIPT_AUTO_STAR_FT,
  setAutoStar,
  setAutoStarExpiring,
  setAutoStarThreshold,
  setReceiptAutoStar,
  setReceiptAutoStarThreshold,
  useAutoStar,
  useAutoStarExpiring,
  useAutoStarThreshold,
  useReceiptAutoStar,
  useReceiptAutoStarThreshold,
} from "@/lib/store";

// Auto-starring: on/off, and the amount from which a star is added. One
// setting for single items and one for whole receipts (own amount, own switch).
export default function ThresholdSetting({ kind = "items" }: { kind?: "items" | "receipts" }) {
  const receipts = kind === "receipts";
  const itemOn = useAutoStar();
  const soonOn = useAutoStarExpiring();
  const itemThreshold = useAutoStarThreshold();
  const receiptOn = useReceiptAutoStar();
  const receiptThreshold = useReceiptAutoStarThreshold();
  const on = receipts ? receiptOn : itemOn;
  const thresholdHuf = receipts ? receiptThreshold : itemThreshold;
  const setOn = receipts ? setReceiptAutoStar : setAutoStar;
  const setThreshold = receipts ? setReceiptAutoStarThreshold : setAutoStarThreshold;
  const defaultFt = receipts ? DEFAULT_RECEIPT_AUTO_STAR_FT : DEFAULT_AUTO_STAR_FT;
  const { fmt, currency, rates } = useMoney();
  const { t } = useT();
  const uid = useId();
  const r = rates ?? FALLBACK_RATES;
  const shown = Math.round(convert(thresholdHuf, "HUF", currency, r));
  const [draft, setDraft] = useState<string | null>(null);

  function save(value: string) {
    const n = Number(value.replace(/\s/g, "").replace(",", "."));
    if (Number.isFinite(n) && n > 0) {
      setThreshold(Math.round(convert(n, currency, "HUF", r)));
    }
    setDraft(null);
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-emerald-600"
        />
        {receipts ? t.settings.receiptAutoOn : t.settings.autoOn}
      </label>
      <div
        className={`flex flex-wrap items-center gap-3 ${on ? "" : "opacity-50"}`}
      >
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <span id={`${uid}-from`} className="text-sm">{t.settings.from}</span>
          <input
            type="number"
            min={1}
            inputMode="numeric"
            // Named by its visible words ("From … HUF", WCAG 2.5.3), with
            // which amount it is as the description.
            aria-labelledby={`${uid}-from ${uid}-cur`}
            aria-describedby={`${uid}-what`}
            disabled={!on}
            value={draft ?? shown}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => save(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save(e.currentTarget.value)}
            className="w-36 rounded-[10px] bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint px-3 py-2"
          />
          <span id={`${uid}-cur`} className="text-sm">{currency}</span>
          <span id={`${uid}-what`} className="sr-only">
            {receipts ? t.settings.receiptAutoAmount(currency) : t.settings.autoAmount(currency)}
          </span>
        </label>
        <button
          disabled={!on}
          onClick={() => setThreshold(defaultFt)}
          className="text-sm text-label-2 underline hover:text-label"
        >
          {t.settings.reset(fmt(defaultFt))}
        </button>
      </div>
      {!receipts && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={soonOn}
            onChange={(e) => setAutoStarExpiring(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-emerald-600"
          />
          {t.settings.autoSoon}
        </label>
      )}
    </div>
  );
}
