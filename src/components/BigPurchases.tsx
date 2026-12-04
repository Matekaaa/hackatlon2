"use client";

import Link from "next/link";
import ItemList from "./ItemList";
import { useMoney } from "./useMoney";
import { allItems, toHuf } from "@/lib/spending";
import { useBigPurchaseThreshold, useReceipts } from "@/lib/store";

export default function BigPurchases() {
  const receipts = useReceipts();
  const threshold = useBigPurchaseThreshold();
  const { fmt, rates } = useMoney();
  const items = allItems(receipts)
    .filter((i) => toHuf(i, rates) >= threshold)
    .sort((a, b) => toHuf(b, rates) - toHuf(a, rates));
  const totalHuf = items.reduce((s, i) => s + toHuf(i, rates), 0);

  return (
    <>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        Showing every item from {fmt(threshold)} upwards.{" "}
        <Link
          href="/settings"
          className="text-emerald-700 underline dark:text-emerald-400"
        >
          Change in Settings
        </Link>
      </p>
      {items.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400">
          No items from {fmt(threshold)} upwards yet.
        </section>
      ) : (
        <section className="rounded-2xl border border-emerald-500 bg-emerald-50 p-5 dark:bg-emerald-950/40">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">
              {items.length} item{items.length > 1 && "s"}
            </h2>
            <span className="text-xl font-bold">{fmt(totalHuf)}</span>
          </div>
          <div className="mt-2">
            <ItemList items={items} showCategory />
          </div>
        </section>
      )}
    </>
  );
}
