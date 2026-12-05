"use client";

// F6's one-tap kind fix, used on the scan review and the item page (the
// digital twin itself, F7, is laid out in ItemDetails).

import { useT } from "./useT";
import { lineKind, type Kind, type KindLine } from "@/lib/classify";
import { FALLBACK_RATES } from "@/lib/currency";
import { useCollectibleMinFt } from "@/lib/store";

// The kind of a line with the user's collectible amount from Settings.
export function useLineKind() {
  const minFt = useCollectibleMinFt();
  return (l: KindLine, r: { date: string; currency: string }) =>
    lineKind(l, r, { collectibleMinFt: minFt, rates: FALLBACK_RATES });
}

// The two groups: Consumables (used up) and Valuables (digital twin). A
// drink that keeps its value is a Valuables twin too (the "collectible" kind,
// set by the rules in src/lib/classify.ts, not picked here).
const KINDS: Kind[] = ["consumable", "durable"];

// "Consumable (used up) / Valuable (digital twin)", one tap each.
export function KindControl({
  value,
  name,
  onChange,
}: {
  value: Kind;
  name: string;
  onChange: (k: Kind) => void;
}) {
  const { t } = useT();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div
        role="group"
        aria-label={t.twin.kindLabel(name)}
        className="inline-flex w-full max-w-sm gap-0.5 rounded-[9px] bg-fill p-0.5 text-footnote"
      >
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={(value === "consumable") === (k === "consumable")}
            onClick={() => (value === "consumable") !== (k === "consumable") && onChange(k)}
            className={`min-h-8 flex-1 rounded-[7px] px-2 py-1 transition-[background-color,box-shadow] duration-200 ${
              (value === "consumable") === (k === "consumable")
                ? "bg-cell font-semibold shadow-[0_3px_8px_#0000001f,0_3px_1px_#0000000a] dark:bg-[#636366]"
                : "text-label hover:bg-fill"
            }`}
          >
            {t.twin.kind[k]}
          </button>
        ))}
      </div>
    </div>
  );
}
