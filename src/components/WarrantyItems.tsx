"use client";

import Link from "next/link";
import ItemList from "./ItemList";
import { useT } from "./useT";
import { getCategory } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { allItems, warrantyItems } from "@/lib/spending";
import { useBigPurchaseThreshold, useReceipts } from "@/lib/store";
import { guaranteeTypes, type GuaranteeType } from "@/lib/warranty";
import GuaranteeBadge from "./GuaranteeBadge";

export default function WarrantyItems({ slug }: { slug: string }) {
  const { t, lang } = useT();
  const name = categoryText(getCategory(slug)!, lang).name;
  const receipts = useReceipts();
  const threshold = useBigPurchaseThreshold();
  const all = warrantyItems(allItems(receipts)).filter(
    (i) => i.category === slug,
  );
  const items = all.filter((i) => !i.expired);
  const expired = all.filter((i) => i.expired);

  if (all.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-stone-700 dark:bg-stone-900">
        <p className="text-stone-600 dark:text-stone-400">
          {t.warranty.none(name)}
        </p>
        <Link
          href={`/categories/${slug}`}
          className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {t.warranty.seeAll(name)}
        </Link>
      </section>
    );
  }

  return (
    <>
      <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="font-semibold">
          {t.warranty.under(items.length)}
        </h2>
        <p className="text-sm text-stone-500">{t.warranty.soonest}</p>
        <div className="mt-2">
          {items.length > 0 ? (
            <ItemList items={items} threshold={threshold} editWarranty />
          ) : (
            <p className="py-2 text-sm text-stone-500">
              {t.warranty.allExpired(name)}
            </p>
          )}
        </div>
      </section>
      {expired.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 opacity-80 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="font-semibold text-red-700 dark:text-red-400">
            {t.warranty.expiredCount(expired.length)}
          </h2>
          <div className="mt-2">
            <ItemList items={expired} threshold={threshold} editWarranty />
          </div>
        </section>
      )}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 text-sm dark:border-stone-800 dark:bg-stone-900">
        <h2 className="font-semibold">Guarantee types in Hungary</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {(Object.keys(guaranteeTypes) as GuaranteeType[]).map((t) => (
            <li key={t}>
              <GuaranteeBadge type={t} />{" "}
              <span className="text-stone-500">({guaranteeTypes[t].hu})</span>
              <span className="ml-1 text-stone-500">
                · {all.filter((i) => i.guaranteeType === t).length} here
              </span>
              <p className="mt-0.5 text-stone-600 dark:text-stone-400">
                {guaranteeTypes[t].description}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-stone-500">
          A paid warranty bought at the till is read from the receipt and
          counted automatically. Only a free extra from the store or the
          manufacturer is entered by hand, with “Got a free extra warranty?”
          on the item.
        </p>
        <p className="mt-1 text-xs text-stone-500">
          Product guarantee (termékszavatosság) against the manufacturer also
          lasts 2 years, from when it put the product on the market.
        </p>
      </section>
    </>
  );
}
