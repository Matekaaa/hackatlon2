"use client";

import Link from "next/link";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { itemName } from "@/lib/i18n";
import { itemHref, itemKey, todayIso, type Item } from "@/lib/spending";
import { useWarrantyAlertsEverywhere } from "@/lib/store";
import { useStars } from "./useStars";
import { warrantyStage } from "@/lib/warranty";
import { ReturnChip } from "./ReturnCountdown";

// Each row shows the star, name and price. Clicking it opens the item's own
// page, where everything else is shown and can be changed.
export default function ItemList({
  items,
  currentReceiptId,
  warrantyPage,
  select,
  cheaper,
}: {
  items: Item[];
  // The receipt this list is shown on (for the "cheaper at" notes).
  currentReceiptId?: string;
  // Shown on a Warranties page: the "!" for guarantees running out always
  // shows here; elsewhere only if the setting allows it.
  warrantyPage?: boolean;
  // Picking items (for the calendar or the insurance PDF): a click selects or unselects the row
  // instead of opening it.
  select?: { selected: string[]; toggle: (key: string) => void };
  // On a receipt page: lines of that receipt that cost less at the savings
  // report's retailer, by line index. Shown as "→ 315 Ft at Lidl".
  cheaper?: Record<number, { cost: number; chain: string; similar: boolean }>;
}) {
  const { fmt } = useMoney();
  const { isStarred, toggle } = useStars();
  const { t, lang } = useT();
  const alertsEverywhere = useWarrantyAlertsEverywhere();
  const showAlerts = warrantyPage || alertsEverywhere;
  // The clock is only read when some item has a guarantee date.
  const today = items.some((l) => l.guaranteeEnds) ? todayIso() : "";
  return (
    <ul className="divide-y divide-stone-100 dark:divide-stone-800">
      {items.map((l, i) => {
        const saved = l.receiptId != null && l.index != null;
        const key = saved ? itemKey(l.receiptId!, l.index!) : `row-${i}`;
        const starred = isStarred(l);
        const soon = showAlerts && warrantyStage(l.date, l.guaranteeEnds, today) === "soon";
        const cmp =
          l.index != null && l.receiptId === currentReceiptId ? cheaper?.[l.index] : undefined;
        const picked = select?.selected.includes(key) ?? false;
        const body = (
          <>
            {select ? (
              <span className="flex items-center gap-2">
                {/* A tick box, so it is clear the row is being picked. */}
                <span
                  aria-hidden
                  className={`grid h-4 w-4 shrink-0 place-items-center rounded border-2 text-[10px] leading-none font-bold ${
                    picked
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-stone-400 bg-white dark:border-stone-500 dark:bg-transparent"
                  }`}
                >
                  {picked ? "✓" : ""}
                </span>
                <span className="font-medium">{itemName(l, lang)}</span>
              </span>
            ) : (
              <span className="font-medium">{itemName(l, lang)}</span>
            )}
            <span className="flex shrink-0 items-center gap-2">
              {l.guaranteeEnds && <ReturnChip deliveredOn={l.deliveredOn || l.receiptDeliveredOn} today={today} compact />}
              {soon && (
                <span
                  role="img"
                  aria-label={t.guarantee.soonTitle}
                  title={t.guarantee.soonTitle}
                  className="grid h-4 w-4 place-items-center rounded-full bg-red-100 text-[10px] leading-none font-bold text-red-700 dark:bg-red-900/50 dark:text-red-300"
                >
                  !
                </span>
              )}
              <span className="flex flex-col items-end leading-tight">
                {fmt(l.lineTotal, l.currency)}
                {cmp && (
                  <span
                    data-testid="line-cheaper"
                    title={cmp.similar ? t.savings.similarMark : undefined}
                    className="text-[11px] font-medium whitespace-nowrap text-emerald-700 dark:text-emerald-400"
                  >
                    {t.savings.lineCheaper(`${cmp.similar ? "≈ " : ""}${fmt(cmp.cost)}`, cmp.chain)}
                  </span>
                )}
              </span>
              {!select && saved && (
                <span aria-hidden className="text-xs text-stone-400">
                  ›
                </span>
              )}
            </span>
          </>
        );
        const rowClass =
          "flex flex-1 items-center justify-between gap-4 rounded-lg px-1 py-1 text-left";
        return (
          <li key={key} className="py-1 text-sm">
            <div className="flex items-center gap-2">
              {saved && (
                <button
                  onClick={() => toggle(l)}
                  aria-pressed={starred}
                  aria-label={starred ? t.item.unstarItem : t.item.starItem}
                  title={starred ? t.item.unstar : t.item.star}
                  className={`text-lg leading-5 ${
                    starred ? "text-amber-500" : "text-stone-300 hover:text-amber-500 dark:text-stone-600"
                  }`}
                >
                  {starred ? "★" : "☆"}
                </button>
              )}
              {select ? (
                <button
                  onClick={() => select.toggle(key)}
                  aria-pressed={picked}
                  className={`${rowClass} px-2 transition ${
                    picked
                      ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-400 dark:bg-emerald-900/40 dark:text-emerald-100 dark:ring-emerald-700"
                      : "hover:bg-stone-50 dark:hover:bg-stone-800/60"
                  }`}
                >
                  {body}
                </button>
              ) : saved ? (
                <Link
                  href={itemHref(l.category, l.receiptId!, l.index!)}
                  data-testid="item-link"
                  title={t.item.open(itemName(l, lang))}
                  className={`${rowClass} hover:bg-stone-50 dark:hover:bg-stone-800/60`}
                >
                  {body}
                </Link>
              ) : (
                <div className={rowClass}>{body}</div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
