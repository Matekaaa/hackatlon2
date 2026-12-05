"use client";

// First step of the claim assistant when no item is chosen yet: what it helps
// with, then a searchable list of items with a guarantee (running ones first).
// `category` (from ?c=) limits the list, e.g. when opened from a category's
// Warranties page.

import Link from "next/link";
import { useState } from "react";
import { useT } from "./useT";
import Icon from "./Icon";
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
        <h1 className="text-large-title">{t.claim.helpTitle}</h1>
        <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">{t.claim.helpIntro}</p>
        {/* What the assistant can help with. Plain text, not buttons: the
            choice comes after an item is picked. */}
        <p className="mt-4 text-sm text-label-2">{t.claim.helpCasesLead}</p>
        <ul data-testid="help-cases" className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-label-2">
          {t.claim.helpCases.map((c) => (
            <li key={c.text} className="flex items-center gap-1.5">
              <span aria-hidden>{c.icon}</span>
              {c.text}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[18px] bg-cell shadow-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{t.claim.pickTitle}</h2>
          {cat && (
            <Link
              href="/warranties/help"
              className="inline-flex items-center gap-1.5 rounded-full bg-fill px-3 py-1 text-sm hover:bg-fill-2"
              title={t.claim.showAll}
            >
              {categoryText(cat, lang).name}
              <Icon name="close" size={13} strokeWidth={2.5} />
            </Link>
          )}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.claim.pickSearch}
          aria-label={t.claim.pickSearch}
          className="mt-3 w-full rounded-[14px] bg-cell shadow-card px-4 py-2 outline-none placeholder:text-label-3 focus:ring-2 focus:ring-tint/40"
        />
        {items.length === 0 ? (
          <div className="py-6 text-center text-sm text-label-2">
            <p>{receipts.length === 0 ? t.claim.pickEmpty : t.claim.pickNoMatch}</p>
            {receipts.length === 0 && (
              <Link
                href="/scan"
                className="mt-3 inline-block rounded-full pressable bg-tint px-5 py-2 text-white hover:brightness-110 dark:text-black"
              >
                {t.nav.scan}
              </Link>
            )}
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-sep/70">
            {items.map((i) => {
              return (
                <li key={`${i.receiptId}#${i.index}`}>
                  <Link
                    href={`/warranties/help?r=${encodeURIComponent(i.receiptId!)}&i=${i.index}`}
                    className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-fill/60"
                  >
                    <span className="flex-1">
                      <span className="block font-medium">{itemName(i, lang)}</span>
                      <span className="block text-xs text-label-2">
                        {i.store}, {i.date ? fmtDate(i.date, lang) : ""} ·{" "}
                        <span className={i.expired ? "text-danger" : ""}>
                          {i.expired
                            ? t.claim.pickExpired(fmtDate(i.guaranteeEnds, lang))
                            : t.claim.pickUntil(fmtDate(i.guaranteeEnds, lang))}
                        </span>
                      </span>
                    </span>
                    <span className="text-sm whitespace-nowrap">{fmt(i.lineTotal, i.currency)}</span>
                    <span aria-hidden className="text-label-3">›</span>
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
