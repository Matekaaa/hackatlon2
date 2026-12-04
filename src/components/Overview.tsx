"use client";

import Link from "next/link";
import { useMoney } from "./useMoney";
import { groupOf, groups } from "@/lib/categories";
import { allItems, spendingByCategory, toHuf } from "@/lib/spending";
import { useBigPurchaseThreshold, useReceipts } from "@/lib/store";

const card =
  "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

export default function Overview() {
  const receipts = useReceipts();
  const threshold = useBigPurchaseThreshold();
  const { fmt, rates } = useMoney();

  const items = allItems(receipts);
  const byCategory = spendingByCategory(items, rates);
  const totalHuf = byCategory.reduce((s, x) => s + x.totalHuf, 0);
  const big = items.filter((i) => toHuf(i, rates) >= threshold);
  const bigHuf = big.reduce((s, i) => s + toHuf(i, rates), 0);

  if (receipts.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 py-10">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Photograph your receipt.
        </h1>
        <p className="max-w-2xl text-lg text-stone-600 dark:text-stone-400">
          See where your money goes by category, and keep every warranty,
          return and insurance claim ready.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/scan"
            className="rounded-full bg-emerald-600 px-6 py-3 font-medium text-white hover:bg-emerald-700"
          >
            📷 Scan a receipt
          </Link>
          <Link
            href="/scan?sample=1"
            className="rounded-full border border-stone-300 px-6 py-3 font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
          >
            🧾 Try the sample receipt
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-stone-500">Total spent</p>
            <p className="text-4xl font-bold tracking-tight">{fmt(totalHuf)}</p>
            <p className="mt-1 text-sm text-stone-500">
              {items.length} items from {receipts.length} receipt
              {receipts.length > 1 && "s"}
            </p>
          </div>
          <Link
            href="/scan"
            className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            📷 Scan a receipt
          </Link>
        </div>

        {/* Main groups */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {groups.map((g) => {
            const rows = byCategory.filter((x) => groupOf(x.category) === g.id);
            const t = rows.reduce((s, x) => s + x.totalHuf, 0);
            const n = rows.reduce((s, x) => s + x.count, 0);
            return (
              <Link
                key={g.id}
                href={`/library?f=${g.id}`}
                className="rounded-xl border border-stone-200 p-4 transition hover:border-emerald-500 dark:border-stone-700"
              >
                <p className="text-sm text-stone-500">
                  {g.emoji} {g.name}
                </p>
                <p className="text-2xl font-bold">{fmt(t)}</p>
                <p className="text-xs text-stone-500">
                  {n} item{n !== 1 && "s"}
                  {totalHuf > 0 && ` · ${Math.round((t / totalHuf) * 100)}%`}
                </p>
              </Link>
            );
          })}
        </div>

        {/* Stacked bar */}
        <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
          {byCategory.map(({ category, totalHuf: t }) => (
            <div
              key={category.slug}
              title={`${category.name}: ${fmt(t)}`}
              style={{
                width: `${(t / totalHuf) * 100}%`,
                backgroundColor: category.color,
              }}
            />
          ))}
        </div>

        <ul className="mt-5 divide-y divide-stone-100 dark:divide-stone-800">
          {byCategory.map(({ category, totalHuf: t, count }) => (
            <li key={category.slug}>
              <Link
                href={`/categories/${category.slug}`}
                className="flex items-center gap-3 py-2.5 hover:opacity-80"
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: category.color }}
                />
                <span className="flex-1">
                  {category.emoji} {category.name}
                  <span className="ml-2 text-xs text-stone-500">
                    {count} item{count > 1 && "s"}
                  </span>
                </span>
                <span className="text-sm text-stone-500">
                  {Math.round((t / totalHuf) * 100)}%
                </span>
                <span className="w-28 text-right font-medium">{fmt(t)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Link
        href="/big-purchases"
        className="group rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-md transition hover:shadow-lg"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">💎 Big purchases</h2>
          <span className="text-2xl font-bold">{fmt(bigHuf)}</span>
        </div>
        <p className="mt-1 text-emerald-50">
          {big.length} item{big.length === 1 ? "" : "s"} from {fmt(threshold)}{" "}
          upwards, across all categories, with receipts and guarantee dates
          kept.
        </p>
        <span className="mt-3 inline-block text-sm font-medium underline-offset-4 group-hover:underline">
          Open →
        </span>
      </Link>
    </div>
  );
}
