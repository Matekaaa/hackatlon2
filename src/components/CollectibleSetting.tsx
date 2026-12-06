"use client";

import { useId, useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import { DEFAULT_COLLECTIBLE_MIN_FT } from "@/lib/classify";
import {
  setCollectByPrice,
  setCollectibleMinFt,
  setCollectResort,
  useCollectByPrice,
  useCollectibleMinFt,
  useCollectResort,
} from "@/lib/store";

// F6: whether a wine or spirit becomes a collectible from a price per bottle,
// the amount (stored in HUF), and whether a new amount re-sorts saved items
// too. Same layout as auto-starring (ThresholdSetting): off greys the rest.
export default function CollectibleSetting() {
  const on = useCollectByPrice();
  const resort = useCollectResort();
  const minHuf = useCollectibleMinFt();
  const { fmt, currency, rates } = useMoney();
  const { t } = useT();
  const uid = useId();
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
    <div className="mt-4 flex flex-col gap-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => setCollectByPrice(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-emerald-600"
        />
        {t.settings.collectOn}
      </label>
      <div className={`flex flex-col gap-3 ${on ? "" : "opacity-50"}`}>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <span id={`${uid}-from`} className="text-sm">{t.settings.from}</span>
            <input
              type="number"
              min={1}
              inputMode="numeric"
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
            <span id={`${uid}-what`} className="sr-only">{t.settings.collectFrom}</span>
          </label>
          <button
            disabled={!on}
            onClick={() => setCollectibleMinFt(DEFAULT_COLLECTIBLE_MIN_FT)}
            className="text-sm text-label-2 underline hover:text-label"
          >
            {t.settings.reset(fmt(DEFAULT_COLLECTIBLE_MIN_FT))}
          </button>
        </div>
        <label className={`flex min-h-11 items-center gap-3 text-sm ${on ? "cursor-pointer" : ""}`}>
          <input
            type="checkbox"
            checked={resort}
            disabled={!on}
            onChange={(e) => setCollectResort(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-emerald-600"
          />
          {t.settings.collectResort}
        </label>
      </div>
    </div>
  );
}
