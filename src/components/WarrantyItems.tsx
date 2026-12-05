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
import { useCalendarFile } from "./AddToCalendar";
import { useStars } from "./useStars";
import { itemKey, type Item } from "@/lib/spending";
import { useState } from "react";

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
  const { isStarred } = useStars();
  const addToCalendar = useCalendarFile();
  // Picking guarantees for the calendar: off, or the keys picked so far.
  const [picked, setPicked] = useState<string[] | null>(null);
  const keyOf = (i: Item) => itemKey(i.receiptId!, i.index!);
  const allKeys = items.map(keyOf);
  const starredKeys = items.filter(isStarred).map(keyOf);
  const same = (a: string[], b: string[]) =>
    a.length === b.length && a.every((k) => b.includes(k));
  // The square cycles: all, then starred only, then none.
  const next = (sel: string[]) =>
    sel.length > 0 && same(sel, allKeys)
      ? starredKeys.length > 0 && !same(starredKeys, allKeys)
        ? starredKeys
        : []
      : sel.length > 0 && same(sel, starredKeys)
        ? []
        : allKeys;

  if (all.length === 0) {
    return (
      <section className="rounded-[18px] bg-cell p-10 text-center text-label-2 shadow-card">
        <p className="text-label-2 dark:text-label-3">
          {t.warranty.none(name)}
        </p>
        <Link
          href={`/categories/${slug}`}
          className="mt-4 inline-block rounded-full pressable bg-tint px-5 py-2 text-sm font-medium text-white hover:brightness-110 dark:text-black"
        >
          {t.warranty.seeAll(name)}
        </Link>
      </section>
    );
  }

  return (
    <>
      <section
        id="warranty-active"
        className="scroll-mt-20 rounded-[18px] bg-cell shadow-card p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">
              {t.warranty.under(items.length)}
            </h2>
            <p className="text-sm text-label-2">{t.warranty.soonest}</p>
          </div>
          {items.length > 0 &&
            (picked == null ? (
              <button
                onClick={() => setPicked([])}
                title={t.calendar.pickTitle}
                className="shrink-0 rounded-full pressable px-3 py-1 text-sm font-medium text-tint ring-1 ring-tint/50 hover:bg-tint-soft"
              >
                {t.calendar.pick}
              </button>
            ) : (
              <span className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => setPicked(null)}
                  className="pressable rounded-full bg-fill px-3 py-1 text-sm hover:bg-fill-2"
                >
                  {t.calendar.cancel}
                </button>
                <button
                  disabled={picked.length === 0}
                  onClick={() => {
                    addToCalendar(
                      items.filter((i) => picked.includes(keyOf(i))),
                      name,
                    );
                    setPicked(null);
                  }}
                  title={t.calendar.addAllTitle}
                  className="rounded-full pressable bg-tint px-3 py-1 text-sm font-medium text-white hover:brightness-110 dark:text-black disabled:opacity-40"
                >
                  {t.calendar.addAll(picked.length)}
                </button>
              </span>
            ))}
        </div>
        <div className="mt-2">
          {items.length > 0 ? (
            <>
              {picked != null && (
                <SelectAll
                  state={
                    picked.length === 0 ? false : same(picked, allKeys) ? true : "mixed"
                  }
                  label={
                    picked.length > 0 && same(picked, allKeys)
                      ? starredKeys.length > 0 && !same(starredKeys, allKeys)
                        ? t.calendar.selectStarred
                        : t.calendar.selectNone
                      : picked.length > 0 && same(picked, starredKeys)
                        ? t.calendar.selectNone
                        : t.calendar.selectAll
                  }
                  count={t.calendar.selected(picked.length)}
                  onClick={() => setPicked(next(picked))}
                />
              )}
              <ItemList
                items={pa.slice(items)}
                warrantyPage
                select={
                  picked == null
                    ? undefined
                    : {
                        selected: picked,
                        toggle: (k) =>
                          setPicked((p) =>
                            p == null ? p : p.includes(k) ? p.filter((x) => x !== k) : [...p, k],
                          ),
                      }
                }
              />
              <Pagination p={pa} />
            </>
          ) : (
            <p className="py-2 text-sm text-label-2">
              {t.warranty.allExpired(name)}
            </p>
          )}
        </div>
      </section>
      {expired.length > 0 && (
        <section
          id="warranty-expired"
          className="scroll-mt-20 rounded-[18px] bg-cell shadow-card p-5 opacity-80"
        >
          <h2 className="font-semibold text-danger">
            {t.warranty.expiredCount(expired.length)}
          </h2>
          <div className="mt-2">
            <ItemList items={px.slice(expired)} warrantyPage />
          </div>
          <Pagination p={px} />
        </section>
      )}
      <section className="rounded-[18px] bg-cell shadow-card p-5 text-sm">
        <h2 className="font-semibold">{t.guarantee.typesTitle}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {(Object.keys(guaranteeTypes) as GuaranteeType[]).map((type) => (
            <li key={type}>
              <GuaranteeBadge type={type} />{" "}
              <span className="text-label-2">({guaranteeTypes[type].hu})</span>
              <span className="ml-1 text-label-2">
                · {t.guarantee.here(all.filter((i) => i.guaranteeType === type).length)}
              </span>
              <p className="mt-0.5 text-label-2 dark:text-label-3">
                {guaranteeText(type, lang).description}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-label-2">
          {t.guarantee.typesNote}
        </p>
        <p className="mt-1 text-xs text-label-2">
          {t.guarantee.productNote}
        </p>
      </section>
    </>
  );
}

// The square before a list being picked from: all, starred only, none.
function SelectAll({
  state,
  label,
  count,
  onClick,
}: {
  state: boolean | "mixed";
  label: string;
  count: string;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-sep py-2 text-sm">
      <button
        role="checkbox"
        aria-checked={state}
        aria-label={label}
        title={label}
        onClick={onClick}
        className={`grid h-5 w-5 place-items-center rounded border-2 text-xs leading-none font-semibold ${
          state === false
            ? "border-label-3"
            : "border-tint bg-tint text-white dark:text-black"
        }`}
      >
        {state === true ? "✓" : state === "mixed" ? "–" : ""}
      </button>
      <span className="text-label-2">{count}</span>
      <span className="text-xs text-label-3">({label})</span>
    </div>
  );
}
