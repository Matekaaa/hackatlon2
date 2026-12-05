"use client";

import Link from "next/link";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import Icon from "./Icon";
import { itemName } from "@/lib/i18n";
import { itemHref, itemKey, todayIso, type Item } from "@/lib/spending";
import { useRecallMarks, useWarrantyAlertsEverywhere } from "@/lib/store";
import { useRecalledKeys } from "./useRecalls";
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
  const recallMarks = useRecallMarks();
  const recalled = useRecalledKeys();
  // The clock is only read when some item has a guarantee date.
  const today = items.some((l) => l.guaranteeEnds) ? todayIso() : "";
  return (
    <ul className="divide-y divide-sep/70">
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
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded border-2 text-xs leading-none font-semibold ${
                    picked
                      ? "border-tint bg-tint text-white dark:text-black"
                      : "border-label-3 bg-transparent"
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
              {recallMarks && saved && recalled.has(key) && (
                <span
                  role="img"
                  aria-label={t.recalls.markTitle}
                  title={t.recalls.markTitle}
                  data-testid="recall-mark"
                  className="grid h-5 w-5 place-items-center rounded-full bg-danger-soft text-xs leading-none font-semibold text-danger"
                >
                  {t.recalls.markLetter}
                </span>
              )}
              {soon && (
                <span
                  role="img"
                  aria-label={t.guarantee.soonTitle}
                  title={t.guarantee.soonTitle}
                  className="grid h-5 w-5 place-items-center rounded-full bg-danger-soft text-xs leading-none font-semibold text-danger"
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
                    className="text-xs font-medium whitespace-nowrap text-tint"
                  >
                    {t.savings.lineCheaper(`${cmp.similar ? "≈ " : ""}${fmt(cmp.cost)}`, cmp.chain)}
                  </span>
                )}
              </span>
              {!select && saved && (
                <span aria-hidden className="text-xs text-label-3">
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
                  className={`pressable grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${
                    starred ? "text-label" : "text-label-3 hover:text-label"
                  }`}
                >
                  <Icon name="star" size={18} filled={starred} />
                </button>
              )}
              {select ? (
                <button
                  onClick={() => select.toggle(key)}
                  aria-pressed={picked}
                  className={`${rowClass} px-2 transition ${
                    picked
                      ? "bg-tint-soft text-label ring-1 ring-tint/50"
                      : "hover:bg-fill/60"
                  }`}
                >
                  {body}
                </button>
              ) : saved ? (
                <Link
                  href={itemHref(l.category, l.receiptId!, l.index!)}
                  data-testid="item-link"
                  title={t.item.open(itemName(l, lang))}
                  className={`${rowClass} hover:bg-fill/60`}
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
