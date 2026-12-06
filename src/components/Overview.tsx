"use client";

import Link from "next/link";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { categoryText, groupText } from "@/lib/i18n";
import { groupOf, groups } from "@/lib/categories";
import { allItems, spendingByCategory, toHuf } from "@/lib/spending";
import { useHydrated, useReceipts } from "@/lib/store";
import { useStars } from "./useStars";
import { useOverpaid } from "./useOverpaid";
import HomeAlerts from "./HomeAlerts";
import CountUp from "./CountUp";
import Icon from "./Icon";

// The home page, calm and editorial: one big number, then where it went.
export default function Overview() {
  const receipts = useReceipts();
  const hydrated = useHydrated();
  const { isStarred } = useStars();
  const { fmt, rates } = useMoney();
  const { t, lang } = useT();
  const { checked, overpaidHuf, year, onTableHuf } = useOverpaid();

  const items = allItems(receipts);
  const byCategory = spendingByCategory(items, rates);
  const totalHuf = byCategory.reduce((s, x) => s + x.totalHuf, 0);
  const starred = items.filter(isStarred);
  const starredHuf = starred.reduce((s, i) => s + toHuf(i, rates), 0);

  // Before the receipts load (and in the server HTML) the page still has its
  // heading, so it is never an empty page to a screen reader or crawler.
  if (receipts.length === 0 && !hydrated) {
    return (
      <div className="flex flex-col gap-2 pt-6">
        <h1 className="sr-only">{t.nav.overview}</h1>
        <p role="status" className="text-label-2">
          {t.sync.loading}
        </p>
      </div>
    );
  }
  if (receipts.length === 0) {
    return (
      <div className="flex flex-col gap-16 md:gap-24">
        <section className="flex flex-col items-center gap-5 pt-6 text-center md:pt-16">
          <h1 className="max-w-3xl text-[2.5rem] leading-[1.08] font-semibold tracking-[-0.02em] text-balance sm:text-[3.5rem] md:text-[4rem]">
            {t.overview.heroTitle}
          </h1>
          <p className="max-w-xl text-[1.1875rem] leading-snug text-pretty text-label-2 sm:text-[1.3125rem]">
            {t.overview.heroText}
          </p>
          <Link
            href="/scan"
            className="pressable mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-tint px-6 text-[1.0625rem] text-white hover:brightness-110 dark:text-black"
          >
            {t.overview.scan}
          </Link>
        </section>

        <ul className="grid gap-3 md:grid-cols-3">
          {t.overview.pillars.map((p, i) => (
            <li
              key={p.href}
              style={{ animationDelay: `${120 + i * 70}ms` }}
              className="rise flex flex-col rounded-[18px] bg-cell p-7 shadow-card"
            >
              <h2 className="text-[1.3125rem] leading-tight font-semibold tracking-[-0.01em] text-balance">{p.title}</h2>
              <p className="mt-3 flex-1 text-subhead text-label-2">{p.text}</p>
              <Link href={p.href} className="group mt-5 inline-flex items-center gap-0.5 text-subhead text-tint">
                <span className="group-hover:underline">{p.cta}</span>
                <Icon name="chevronRight" size={14} strokeWidth={2.25} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // Consumables and Valuables always; Services & fees only when there are any.
  const groupCards = groups
    .map((g) => {
      const rows = byCategory.filter((x) => groupOf(x.category) === g.id);
      return { g, sum: rows.reduce((s, x) => s + x.totalHuf, 0), n: rows.reduce((s, x) => s + x.count, 0) };
    })
    .filter((x) => x.g.id !== "service" || x.n > 0);

  return (
    <div className="flex flex-col gap-12">
      <h1 className="sr-only">{t.nav.overview}</h1>
      {checked > 0 && (
        <Link href="/receipts" className="pressable flex flex-col gap-1 self-start">
          <span className="text-subhead text-label-2">{t.ledger.overpaid}</span>
          <CountUp
            value={overpaidHuf}
            format={(n) => fmt(n)}
            className="text-[3rem] leading-none font-semibold tracking-[-0.03em] sm:text-[4rem]"
          />
          {year && (
            <span className="mt-2 text-subhead text-tint">
              {year.basis === "own"
                ? t.savings.yearlyOwn(fmt(year.amount), year.receipts)
                : t.savings.yearlyWeekly(fmt(year.amount))}
            </span>
          )}
          {onTableHuf > 0 && (
            <span data-testid="overview-ontable" className="mt-1 text-subhead text-label-2">
              {t.savings.onTable(fmt(onTableHuf))}
            </span>
          )}
        </Link>
      )}
      <section className="flex flex-col gap-1">
        <p className="text-subhead text-label-2">{t.overview.totalSpent}</p>
        <CountUp
          value={totalHuf}
          format={(n) => fmt(n)}
          className={
            checked > 0
              ? "text-[2.25rem] leading-none font-semibold tracking-[-0.03em] sm:text-[3rem]"
              : "text-[3rem] leading-none font-semibold tracking-[-0.03em] sm:text-[4rem]"
          }
        />
        <p className="mt-2 text-subhead text-label-2">
          {t.overview.itemsFromReceipts(items.length, receipts.length)}
        </p>
      </section>

      <HomeAlerts />

      <section aria-label={t.overview.groups} className={`grid gap-3 ${groupCards.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {groupCards.map(({ g, sum, n }, i) => {
          return (
            <Link
              key={g.id}
              href={`/library?f=${g.id}`}
              style={{ animationDelay: `${80 + i * 60}ms` }}
              className="rise pressable group rounded-[18px] bg-cell p-6 shadow-card"
            >
              <span className="flex items-center justify-between text-subhead text-label-2">
                {groupText(g, lang).name}
                <Icon name="chevronRight" size={16} strokeWidth={2.25} className="text-label-3 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-2 block text-[2rem] leading-tight font-semibold tracking-[-0.02em] tabular-nums">{fmt(sum)}</span>
              <span className="mt-1 block text-footnote text-label-2">
                {t.itemsShort(n)}
                {totalHuf > 0 && ` · ${Math.round((sum / totalHuf) * 100)}%`}
              </span>
            </Link>
          );
        })}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-title-2">{t.overview.byCategory}</h2>
        <ul className="overflow-hidden rounded-[18px] bg-cell shadow-card">
          {byCategory.map(({ category, totalHuf: amount, count }, i) => (
            <li key={category.slug} className="group/c">
              <Link
                href={`/categories/${category.slug}`}
                className="block px-6 transition-colors hover:bg-fill/50"
              >
                <span className="block border-b border-sep/70 py-4 group-last/c:border-b-0">
                  <span className="flex items-baseline gap-3">
                    <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                      <span className="text-body sm:min-w-0 sm:flex-1 sm:truncate">{categoryText(category, lang).name}</span>
                      <span className="text-footnote text-label-2 tabular-nums">
                        {t.itemsShort(count)} · {Math.round((amount / totalHuf) * 100)}%
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-body font-medium tabular-nums sm:w-28">{fmt(amount)}</span>
                  </span>
                  {/* Share of all spending, the same number as the % above: one quiet bar, drawn in once. */}
                  <span aria-hidden className="mt-2.5 block h-1 overflow-hidden rounded-full bg-fill">
                    <span
                      style={{ width: `${totalHuf > 0 ? (amount / totalHuf) * 100 : 0}%`, animationDelay: `${150 + i * 45}ms` }}
                      className="bar-grow block h-full rounded-full bg-label/80"
                    />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Link
        href="/library?f=starred"
        className="pressable group flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[18px] bg-cell p-6 shadow-card"
      >
        <span className="min-w-56 flex-1">
          <span className="flex items-center gap-2 text-headline">
            <Icon name="star" size={18} filled />
            {t.nav.starred}
          </span>
          <span className="mt-1 block text-subhead text-label-2">{t.overview.starredText(starred.length)}</span>
        </span>
        <span className="ml-auto flex items-center gap-4">
          <span className="text-title-2 tabular-nums">{fmt(starredHuf)}</span>
          <Icon name="chevronRight" size={18} strokeWidth={2.25} className="text-label-3 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    </div>
  );
}
