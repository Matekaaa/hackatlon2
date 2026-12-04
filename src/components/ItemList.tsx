"use client";

import Link from "next/link";
import { useMoney } from "./useMoney";
import { getCategory } from "@/lib/categories";
import { itemKey, todayIso, toHuf, type Item } from "@/lib/spending";
import { toggleStar, useStarred } from "@/lib/store";
import { guaranteeLabel } from "@/lib/warranty";
import GuaranteeBadge from "./GuaranteeBadge";

export default function ItemList({
  items,
  showCategory,
  threshold,
}: {
  items: Item[];
  showCategory?: boolean;
  threshold?: number; // HUF; marks items at or above it
}) {
  const { fmt, rates } = useMoney();
  const starred = useStarred();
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
              {c.emoji} {c.name}
            </Link>
          ) : null,
          l.store ? `${l.store}, ${l.date}` : null,
          l.guaranteeEnds ? (
            l.guaranteeEnds < todayIso() ? (
              <span key="g" className="text-red-600 dark:text-red-400">
                {guaranteeLabel(l)} expired {l.guaranteeEnds}
              </span>
            ) : (
              <span key="g">
                <GuaranteeBadge type={l.guaranteeType} years={l.guaranteeYears} />{" "}
                until {l.guaranteeEnds}
              </span>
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
                  aria-label={isStarred ? "Unstar item" : "Star item"}
                  title={isStarred ? "Unstar" : "Star"}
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
                  {l.productName}
                  {threshold != null && toHuf(l, rates) >= threshold && (
                    <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs whitespace-nowrap text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">
                      💎 Big purchase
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
              </div>
            </div>
            <div className="shrink-0">{fmt(l.lineTotal, l.currency)}</div>
          </li>
        );
      })}
    </ul>
  );
}
