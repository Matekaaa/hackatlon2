"use client";

import Link from "next/link";
import ItemList from "./ItemList";
import SortControl, { useSort } from "./SortControl";
import { sortItems } from "@/lib/sorting";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { PAGE_SPECS } from "@/lib/pagination";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { getCategory } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { allItems, toHuf } from "@/lib/spending";
import { useReceipts } from "@/lib/store";

export default function CategoryItems({ slug }: { slug: string }) {
  const { t, lang } = useT();
  const name = categoryText(getCategory(slug)!, lang).name;
  const receipts = useReceipts();
  const { fmt, rates } = useMoney();
  const sort = useSort();
  const items = sortItems(
    allItems(receipts).filter((i) => i.category === slug),
    sort,
    lang,
    rates,
  );
  const totalHuf = items.reduce((s, i) => s + toHuf(i, rates), 0);
  const p = usePagination(items.length, PAGE_SPECS.items, "category-items");

  if (items.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-stone-700 dark:bg-stone-900">
        <p className="text-stone-600 dark:text-stone-400">
          {t.category.noItems(name)}
        </p>
        <Link
          href="/scan"
          className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {t.nav.scan}
        </Link>
      </section>
    );
  }

  return (
    <section
      id="category-items"
      className="scroll-mt-20 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">
          {t.items(items.length)}
        </h2>
        <span className="text-xl font-bold">{fmt(totalHuf)}</span>
      </div>
      <div className="mt-3 flex justify-end">
        <SortControl />
      </div>
      <div className="mt-2">
        <ItemList items={p.slice(items)} editWarranty />
      </div>
      <Pagination p={p} />
    </section>
  );
}
