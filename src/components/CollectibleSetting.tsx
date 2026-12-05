"use client";

import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import { DEFAULT_COLLECTIBLE_MIN_FT } from "@/lib/classify";
import { setCollectibleMinFt, useCollectibleMinFt } from "@/lib/store";

// F6: the price per bottle from which a wine or spirit is a collectible.
// Stored in HUF, like the auto-star amounts (see ThresholdSetting).
export default function CollectibleSetting() {
  const minHuf = useCollectibleMinFt();
  const { fmt, currency, rates } = useMoney();
  const { t } = useT();
  const r = rates ?? FALLBACK_RATES;
  const shown = Math.round(convert(minHuf, "HUF", currency, r));
  const [draft, setDraft] = useState<string | null>(null);

  function save(value: string) {
    const n = Number(value.replace(/\s/g, "").replace(",", "."));
    if (Number.isFinite(n) && n > 0) {
      setCollectibleMinFt(Math.round(convert(n, currency, "HUF", r)));
    }
    setDraft(null);
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <label className="flex flex-wrap items-center gap-2">
        <span className="text-sm">{t.settings.collectFrom}</span>
        <input
          type="number"
          min={1}
          inputMode="numeric"
          aria-label={t.settings.collectFrom}
          value={draft ?? shown}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => save(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save(e.currentTarget.value)}
          className="w-36 rounded-[10px] bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint px-3 py-2"
        />
        <span className="text-sm">{currency}</span>
      </label>
      <button
        onClick={() => setCollectibleMinFt(DEFAULT_COLLECTIBLE_MIN_FT)}
        className="text-sm text-label-2 underline hover:text-label"
      >
        {t.settings.reset(fmt(DEFAULT_COLLECTIBLE_MIN_FT))}
      </button>
    </div>
  );
}
