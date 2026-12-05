"use client";

import Link from "next/link";
import ItemList from "./ItemList";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { PAGE_SPECS } from "@/lib/pagination";
import { useT } from "./useT";
import { getCategory } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { allItems, warrantyItems } from "@/lib/spending";
import { useReceipts } from "@/lib/store";
import { guaranteeText, guaranteeTypes, type GuaranteeType } from "@/lib/warranty";
import GuaranteeBadge from "./GuaranteeBadge";
import { AddAllToCalendar } from "./AddToCalendar";

export default function WarrantyItems({ slug }: { slug: string }) {
  const { t, lang } = useT();
  const name = categoryText(getCategory(slug)!, lang).name;
  const receipts = useReceipts();
  const all = warrantyItems(allItems(receipts)).filter(
    (i) => i.category === slug,
  );
  const items = all.filter((i) => !i.expired);
  const expired = all.filter((i) => i.expired);
  const pa = usePagination(items.length, PAGE_SPECS.warranties, "warranty-active");
  const px = usePagination(expired.length, PAGE_SPECS.expiredWarranties, "warranty-expired");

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
      <Link
        href={`/warranties/help?c=${slug}`}
        className="group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 transition hover:border-emerald-500 dark:border-emerald-800 dark:bg-emerald-950/40"
      >
        <span className="flex items-center gap-3">
          <span className="text-2xl">🛠️</span>
          <span>
            <span className="block font-semibold">{t.claim.bannerTitle}</span>
            <span className="block text-sm text-stone-600 dark:text-stone-400">{t.claim.bannerText}</span>
          </span>
        </span>
        <span className="rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white group-hover:bg-emerald-700">
          {t.claim.bannerCta}
        </span>
      </Link>
      <section
        id="warranty-active"
        className="scroll-mt-20 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">
              {t.warranty.under(items.length)}
            </h2>
            <p className="text-sm text-stone-500">{t.warranty.soonest}</p>
          </div>
          <AddAllToCalendar items={items} name={name} />
        </div>
        <div className="mt-2">
          {items.length > 0 ? (
            <>
              <ItemList items={pa.slice(items)} editWarranty warrantyPage />
              <Pagination p={pa} />
            </>
          ) : (
            <p className="py-2 text-sm text-stone-500">
              {t.warranty.allExpired(name)}
            </p>
          )}
        </div>
      </section>
      {expired.length > 0 && (
        <section
          id="warranty-expired"
          className="scroll-mt-20 rounded-2xl border border-stone-200 bg-white p-5 opacity-80 dark:border-stone-800 dark:bg-stone-900"
        >
          <h2 className="font-semibold text-red-700 dark:text-red-400">
            {t.warranty.expiredCount(expired.length)}
          </h2>
          <div className="mt-2">
            <ItemList items={px.slice(expired)} editWarranty warrantyPage />
          </div>
          <Pagination p={px} />
        </section>
      )}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 text-sm dark:border-stone-800 dark:bg-stone-900">
        <h2 className="font-semibold">{t.guarantee.typesTitle}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {(Object.keys(guaranteeTypes) as GuaranteeType[]).map((type) => (
            <li key={type}>
              <GuaranteeBadge type={type} />{" "}
              <span className="text-stone-500">({guaranteeTypes[type].hu})</span>
              <span className="ml-1 text-stone-500">
                · {t.guarantee.here(all.filter((i) => i.guaranteeType === type).length)}
              </span>
              <p className="mt-0.5 text-stone-600 dark:text-stone-400">
                {guaranteeText(type, lang).description}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-stone-500">
          {t.guarantee.typesNote}
        </p>
        <p className="mt-1 text-xs text-stone-500">
          {t.guarantee.productNote}
        </p>
      </section>
    </>
  );
}
