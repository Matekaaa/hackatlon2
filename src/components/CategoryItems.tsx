"use client";

import Link from "next/link";
import ItemList from "./ItemList";
import { useMoney } from "./useMoney";
import { allItems, toHuf } from "@/lib/spending";
import { useBigPurchaseThreshold, useReceipts } from "@/lib/store";

export default function CategoryItems({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) {
  const receipts = useReceipts();
  const threshold = useBigPurchaseThreshold();
  const { fmt, rates } = useMoney();
  const items = allItems(receipts).filter((i) => i.category === slug);
  const totalHuf = items.reduce((s, i) => s + toHuf(i, rates), 0);

  if (items.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-stone-700 dark:bg-stone-900">
        <p className="text-stone-600 dark:text-stone-400">
          No items in {name} yet.
        </p>
        <Link
          href="/scan"
          className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Scan a receipt
        </Link>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">
          {items.length} item{items.length > 1 && "s"}
        </h2>
        <span className="text-xl font-bold">{fmt(totalHuf)}</span>
      </div>
      <div className="mt-2">
        <ItemList items={items} threshold={threshold} editWarranty />
      </div>
    </section>
  );
}
