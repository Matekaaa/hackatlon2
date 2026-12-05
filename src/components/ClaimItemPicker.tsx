"use client";

// First step of the claim assistant when no item is chosen yet: what it helps
// with, then a searchable list of items with a guarantee (running ones first).
// `category` (from ?c=) limits the list, e.g. when opened from a category's
// Warranties page.

import Link from "next/link";
import { useState } from "react";
import { useT } from "./useT";
import { useMoney } from "./useMoney";
import { getCategory } from "@/lib/categories";
import { categoryText, fmtDate, itemName } from "@/lib/i18n";
import { allItems, matchesQuery, warrantyItems } from "@/lib/spending";
import { useReceipts } from "@/lib/store";

export default function ClaimItemPicker({ category }: { category: string | null }) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const receipts = useReceipts();
  const [query, setQuery] = useState("");
  const cat = category ? getCategory(category) : undefined;
  const items = warrantyItems(allItems(receipts)).filter(
    (i) => (!cat || i.category === cat.slug) && i.lineTotal > 0 && matchesQuery(i, query),
  );

  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="text-5xl">🛠️</div>
        <h1 className="mt-3 text-3xl font-bold">{t.claim.helpTitle}</h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">{t.claim.helpIntro}</p>
        <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          {t.claim.helpCases.map((c) => (
            <li
              key={c}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 dark:border-stone-800 dark:bg-stone-900"
            >
              {c}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{t.claim.pickTitle}</h2>
          {cat && (
            <Link
              href="/warranties/help"
              className="rounded-full bg-stone-100 px-3 py-1 text-sm hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
              title={t.claim.showAll}
            >
              {cat.emoji} {categoryText(cat, lang).name} ✕
            </Link>
          )}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.claim.pickSearch}
          aria-label={t.claim.pickSearch}
          className="mt-3 w-full rounded-xl border border-stone-200 bg-white px-4 py-2 outline-none placeholder:text-stone-400 focus:border-emerald-500 dark:border-stone-700 dark:bg-stone-950"
        />
        {items.length === 0 ? (
          <div className="py-6 text-center text-sm text-stone-500">
            <p>{receipts.length === 0 ? t.claim.pickEmpty : t.claim.pickNoMatch}</p>
            {receipts.length === 0 && (
              <Link
                href="/scan"
                className="mt-3 inline-block rounded-full bg-emerald-600 px-5 py-2 font-medium text-white hover:bg-emerald-700"
              >
                📷 {t.nav.scan}
              </Link>
            )}
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
            {items.map((i) => {
              const c = getCategory(i.category);
              return (
                <li key={`${i.receiptId}#${i.index}`}>
                  <Link
                    href={`/warranties/help?r=${encodeURIComponent(i.receiptId!)}&i=${i.index}`}
                    className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-stone-50 dark:hover:bg-stone-800/60"
                  >
                    <span className="text-xl">{c?.emoji}</span>
                    <span className="flex-1">
                      <span className="block font-medium">{itemName(i, lang)}</span>
                      <span className="block text-xs text-stone-500">
                        {i.store}, {i.date ? fmtDate(i.date, lang) : ""} ·{" "}
                        <span className={i.expired ? "text-red-600 dark:text-red-400" : ""}>
                          {i.expired
                            ? t.claim.pickExpired(fmtDate(i.guaranteeEnds, lang))
                            : t.claim.pickUntil(fmtDate(i.guaranteeEnds, lang))}
                        </span>
                      </span>
                    </span>
                    <span className="text-sm whitespace-nowrap">{fmt(i.lineTotal, i.currency)}</span>
                    <span aria-hidden className="text-stone-400">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
