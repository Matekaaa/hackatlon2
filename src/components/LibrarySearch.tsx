"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import ItemList from "./ItemList";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { PAGE_SPECS } from "@/lib/pagination";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { groupText } from "@/lib/i18n";
import { groups } from "@/lib/categories";
import {
  allItems,
  itemGroup,
  matchesQuery,
  toHuf,
} from "@/lib/spending";
import { useReceipts } from "@/lib/store";
import { useStars } from "./useStars";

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
  const { isStarred } = useStars();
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
    p.delete("page"); // a new search starts on page 1
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== "all") p.set(k, v);
      else p.delete(k);
    }
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  const items = allItems(receipts)
    .filter(
      (i) =>
        matchesQuery(i, q) &&
        (f === "all" ||
          (f === "starred" ? isStarred(i) : itemGroup(i) === f)),
    )
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  // One list paged across both groups: consumables, then valuables. Each
  // section shows its share of the current page, with the group's full
  // count and total in its header.
  const ordered = groups.flatMap((g) => items.filter((i) => itemGroup(i) === g.id));
  const pager = usePagination(ordered.length, PAGE_SPECS.items, "library-results");
  const onPage = pager.slice(ordered);
  const sections = groups
    .map((g) => ({
      ...g,
      all: items.filter((i) => itemGroup(i) === g.id),
      items: onPage.filter((i) => itemGroup(i) === g.id),
    }))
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
        <div id="library-results" className="flex scroll-mt-20 flex-col gap-6">
        {sections.map((g) => (
          <section
            key={g.id}
            className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">
                {g.emoji} {groupText(g, lang).name}{" "}
                <span className="font-normal text-stone-500">
                  · {t.itemsShort(g.all.length)}
                </span>
              </h2>
              <span className="text-xl font-bold">
                {fmt(g.all.reduce((s, i) => s + toHuf(i, rates), 0))}
              </span>
            </div>
            <div className="mt-2">
              <ItemList items={g.items} />
            </div>
          </section>
        ))}
        <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3 empty:hidden dark:border-stone-800 dark:bg-stone-900">
          <Pagination p={pager} bare />
        </div>
        </div>
      )}
    </>
  );
}
