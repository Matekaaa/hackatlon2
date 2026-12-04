"use client";

import Link from "next/link";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { categoryText, fmtDate, groupText, itemName } from "@/lib/i18n";
import { categoriesIn, getCategory, groups } from "@/lib/categories";
import { itemKey, todayIso, toHuf, type Item } from "@/lib/spending";
import { setLineCategory, toggleStar, useStarred } from "@/lib/store";

export default function ItemList({
  items,
  showCategory,
  threshold,
  editable,
}: {
  items: Item[];
  showCategory?: boolean;
  threshold?: number; // HUF; marks items at or above it
  editable?: boolean; // lets the user move an item to another category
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
                {t.item.expired(fmtDate(l.guaranteeEnds, lang))}
              </span>
            ) : (
              t.item.until(fmtDate(l.guaranteeEnds, lang))
            )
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
                {editable && l.receiptId != null && l.index != null && (
                  <select
                    value={l.category}
                    onChange={(e) =>
                      setLineCategory(l.receiptId!, l.index!, e.target.value)
                    }
                    aria-label={t.item.categoryOf(itemName(l, lang))}
                    className="mt-1 rounded-md border border-stone-200 bg-transparent px-1 py-0.5 text-xs text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
                  >
                    {groups.map((g) => (
                      <optgroup key={g.id} label={groupText(g, lang).name}>
                        {categoriesIn(g.id).map((o) => (
                          <option key={o.slug} value={o.slug}>
                            {o.emoji} {categoryText(o, lang).name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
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
