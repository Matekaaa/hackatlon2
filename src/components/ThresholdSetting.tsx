"use client";

import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import {
  DEFAULT_AUTO_STAR_FT,
  setAutoStar,
  setAutoStarThreshold,
  useAutoStar,
  useAutoStarThreshold,
} from "@/lib/store";

// Auto-starring: on/off, and the amount from which items get a star.
export default function ThresholdSetting() {
  const on = useAutoStar();
  const thresholdHuf = useAutoStarThreshold();
  const { fmt, currency, rates } = useMoney();
  const { t } = useT();
  const r = rates ?? FALLBACK_RATES;
  const shown = Math.round(convert(thresholdHuf, "HUF", currency, r));
  const [draft, setDraft] = useState<string | null>(null);

  function save(value: string) {
    const n = Number(value.replace(/\s/g, "").replace(",", "."));
    if (Number.isFinite(n) && n > 0) {
      setAutoStarThreshold(Math.round(convert(n, currency, "HUF", r)));
    }
    setDraft(null);
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => setAutoStar(e.target.checked)}
          className="h-4 w-4 accent-emerald-600"
        />
        {t.settings.autoOn}
      </label>
      <div
        className={`flex flex-wrap items-center gap-3 ${on ? "" : "opacity-50"}`}
      >
        <label className="flex items-center gap-2">
          <span className="text-sm">{t.settings.from}</span>
          <input
            type="number"
            min={1}
            inputMode="numeric"
            disabled={!on}
            value={draft ?? shown}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => save(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save(e.currentTarget.value)}
            className="w-36 rounded-lg border border-stone-300 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-950"
          />
          <span className="text-sm">{currency}</span>
        </label>
        <button
          disabled={!on}
          onClick={() => setAutoStarThreshold(DEFAULT_AUTO_STAR_FT)}
          className="text-sm text-stone-500 underline hover:text-stone-800 dark:hover:text-stone-200"
        >
          {t.settings.reset(fmt(DEFAULT_AUTO_STAR_FT))}
        </button>
      </div>
    </div>
  );
}
