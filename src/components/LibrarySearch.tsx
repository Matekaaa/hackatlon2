"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import ItemList from "./ItemList";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { groupText } from "@/lib/i18n";
import { groups } from "@/lib/categories";
import {
  allItems,
  itemGroup,
  itemKey,
  matchesQuery,
  toHuf,
  type Item,
} from "@/lib/spending";
import { useBigPurchaseThreshold, useReceipts, useStarred } from "@/lib/store";

const filters = [
  { id: "all" },
  { id: "consumable" },
  { id: "valuable" },
  { id: "starred" },
] as const;

// Query (q) and filter (f) live in the URL, so other pages can link to a
// filtered view, e.g. /library?f=starred.
export default function LibrarySearch() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // Typed text is local state so the box stays responsive; the URL follows.
  const [q, setQ] = useState(params.get("q") ?? "");
  const f = filters.some((x) => x.id === params.get("f"))
    ? params.get("f")!
    : "all";

  const receipts = useReceipts();
  const starred = useStarred();
  const threshold = useBigPurchaseThreshold();
  const { fmt, rates } = useMoney();
  const { t, lang } = useT();
  const filterLabel = (id: (typeof filters)[number]["id"]) =>
    id === "all"
      ? t.library.all
      : id === "starred"
        ? `⭐ ${t.nav.starred}`
        : `${groups.find((g) => g.id === id)!.emoji} ${groupText(groups.find((g) => g.id === id)!, lang).name}`;

  function update(next: { q?: string; f?: string }) {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== "all") p.set(k, v);
      else p.delete(k);
    }
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  const isStarred = (i: Item) =>
    starred.includes(itemKey(i.receiptId!, i.index!));
  const items = allItems(receipts)
    .filter(
      (i) =>
        matchesQuery(i, q) &&
        (f === "all" ||
          (f === "starred" ? isStarred(i) : itemGroup(i) === f)),
    )
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const sections = groups
    .map((g) => ({ ...g, items: items.filter((i) => itemGroup(i) === g.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <div className="flex flex-col gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            update({ q: e.target.value });
          }}
          placeholder={t.library.placeholder}
          aria-label={t.library.searchLabel}
          className="rounded-xl border border-stone-200 bg-white px-4 py-2 outline-none placeholder:text-stone-400 focus:border-emerald-500 dark:border-stone-700 dark:bg-stone-900"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.library.filterLabel}>
          {filters.map((x) => (
            <button
              key={x.id}
              onClick={() => update({ f: x.id })}
              aria-pressed={f === x.id}
              className={`rounded-full px-3 py-1 text-sm ${
                f === x.id
                  ? "bg-emerald-600 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
              }`}
            >
              {filterLabel(x.id)}
            </button>
          ))}
        </div>
      </div>

      {sections.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400">
          {receipts.length === 0
            ? t.library.noReceipts
            : f === "starred" && q === ""
              ? t.library.noStarred
              : t.library.noMatch}
        </section>
      ) : (
        sections.map((g) => (
          <section
            key={g.id}
            className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">
                {g.emoji} {groupText(g, lang).name}{" "}
                <span className="font-normal text-stone-500">
                  · {t.items(g.items.length)}
                </span>
              </h2>
              <span className="text-xl font-bold">
                {fmt(g.items.reduce((s, i) => s + toHuf(i, rates), 0))}
              </span>
            </div>
            <div className="mt-2">
              <ItemList items={g.items} showCategory threshold={threshold} />
            </div>
          </section>
        ))
      )}
    </>
  );
}
