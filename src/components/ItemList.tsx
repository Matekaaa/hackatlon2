"use client";

import Link from "next/link";
import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { categoryText, fmtDate, itemName } from "@/lib/i18n";
import { getCategory } from "@/lib/categories";
import { itemKey, todayIso, toHuf, type Item } from "@/lib/spending";
import { setLineExtraWarranty, toggleStar, useStarred } from "@/lib/store";
import { guaranteeDetail, guaranteeLabel } from "@/lib/warranty";
import GuaranteeBadge from "./GuaranteeBadge";
import GuaranteeBar from "./GuaranteeBar";

export default function ItemList({
  items,
  showCategory,
  threshold,
  editWarranty,
}: {
  items: Item[];
  showCategory?: boolean;
  threshold?: number; // HUF; marks items at or above it
  editWarranty?: boolean; // lets the user add extra warranty years
}) {
  const { fmt, rates } = useMoney();
  const starred = useStarred();
  const { t, lang } = useT();
  return (
    <ul className="divide-y divide-stone-100 dark:divide-stone-800">
      {items.map((l, i) => {
        const c = getCategory(l.category);
        const key =
          l.receiptId != null && l.index != null
            ? itemKey(l.receiptId, l.index)
            : null;
        const isStarred = key != null && starred.includes(key);
        const meta = [
          showCategory && c ? (
            <Link key="c" href={`/categories/${c.slug}`} className="hover:underline">
              {c.emoji} {categoryText(c, lang).name}
            </Link>
          ) : null,
          l.store ? `${l.store}, ${l.date ? fmtDate(l.date, lang) : ""}` : null,
          l.guaranteeEnds ? (
            l.guaranteeEnds < todayIso() ? (
              <span key="g" className="text-red-600 dark:text-red-400">
                {t.item.expired(guaranteeLabel(l, lang), fmtDate(l.guaranteeEnds, lang))}
              </span>
            ) : (
              <span key="g">
                <GuaranteeBadge
                  type={l.guaranteeType}
                  years={l.guaranteeYears}
                  detail={guaranteeDetail(l, lang)}
                />{" "}
                {t.item.until(fmtDate(l.guaranteeEnds, lang))}
              </span>
            )
          ) : null,
          l.coversName ? (
            <span key="w" className="text-violet-700 dark:text-violet-300">
              {t.item.paidFor((lang === "hu" ? l.coversNameHu : null) || l.coversName || "")}
            </span>
          ) : null,
          l.extraWarranty?.source === "receipt" ? (
            <span key="p" className="text-violet-700 dark:text-violet-300">
              {t.item.inclPaid(l.extraWarranty.years)}
            </span>
          ) : editWarranty && key && l.coversLine == null && (l.guaranteeEnds || c?.durable) ? (
            <FreeExtra
              key="e"
              years={l.extraWarranty?.years ?? 0}
              onChange={(y) => setLineExtraWarranty(l.receiptId!, l.index!, y)}
            />
          ) : null,
        ].filter(Boolean);
        return (
          <li key={key ?? i} className="flex justify-between gap-4 py-2 text-sm">
            <div className="flex gap-2">
              {key && (
                <button
                  onClick={() => toggleStar(key)}
                  aria-pressed={isStarred}
                  aria-label={isStarred ? t.item.unstarItem : t.item.starItem}
                  title={isStarred ? t.item.unstar : t.item.star}
                  className={`self-start text-lg leading-5 ${
                    isStarred
                      ? "text-amber-500"
                      : "text-stone-300 hover:text-amber-500 dark:text-stone-600"
                  }`}
                >
                  {isStarred ? "★" : "☆"}
                </button>
              )}
              <div>
                <div className="font-medium">
                  {itemName(l, lang)}
                  {threshold != null && toHuf(l, rates) >= threshold && (
                    <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs whitespace-nowrap text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">
                      💎 {t.big.badge}
                    </span>
                  )}
                </div>
                <div className="font-mono text-xs text-stone-500">
                  {l.rawName}
                  {l.quantity !== 1 && ` × ${l.quantity}`}
                </div>
                {meta.length > 0 && (
                  <div className="text-xs text-stone-500">
                    {meta.map((m, j) => (
                      <span key={j}>
                        {j > 0 && " · "}
                        {m}
                      </span>
                    ))}
                  </div>
                )}
                {l.guaranteeEnds && l.date && (
                  <GuaranteeBar from={l.date} to={l.guaranteeEnds} today={todayIso()} />
                )}
              </div>
            </div>
            <div className="shrink-0">{fmt(l.lineTotal, l.currency)}</div>
          </li>
        );
      })}
    </ul>
  );
}

// The optional sub-question for a free extra from the store or manufacturer.
// Only offered when the receipt has no paid warranty for the product, so the
// same extra years can never be entered twice.
function FreeExtra({
  years,
  onChange,
}: {
  years: number;
  onChange: (years: number) => void;
}) {
  const [open, setOpen] = useState(years > 0);
  const { t } = useT();
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-emerald-700 hover:underline dark:text-emerald-400"
      >
        {t.item.freeAsk}
      </button>
    );
  return (
    <label className="whitespace-nowrap">
      {t.item.freeLabel}{" "}
      <select
        value={years}
        onChange={(e) => onChange(Number(e.target.value))}
        className="rounded border border-stone-200 bg-transparent px-1 dark:border-stone-700"
      >
        {[0, 1, 2, 3, 4, 5].map((y) => (
          <option key={y} value={y}>
            {y === 0 ? t.item.none : `+${t.guarantee.years(y)}`}
          </option>
        ))}
      </select>
    </label>
  );
}
