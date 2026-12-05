"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import ItemList from "./ItemList";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { GROUP_PAGE_SPECS, PAGE_SPECS, paramNames } from "@/lib/pagination";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { fmtDate, groupText } from "@/lib/i18n";
import Link from "next/link";
import { chainName } from "@/lib/chains";
import { warrantyStage } from "@/lib/warranty";
import { groups, type GroupId } from "@/lib/categories";
import {
  allItems,
  itemGroup,
  matchesQuery,
  todayIso,
  toHuf,
} from "@/lib/spending";
import { useReceipts, type SavedReceipt } from "@/lib/store";
import { useStars } from "./useStars";

// The chips, in order, then the "More filters" menu for everything else.
const filters = [
  { id: "all" },
  { id: "consumable" },
  { id: "valuable" },
  { id: "receipts" },
  { id: "starred" },
] as const;
const moreFilters = ["expiring"] as const;

// Matching receipts page on their own, like each item group.
const RECEIPT_SPEC = { ...PAGE_SPECS.receipts, key: "b" };

// Query (q) and filter (f) live in the URL, so other pages can link to a
// filtered view, e.g. /library?f=starred.
export default function LibrarySearch() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // Typed text is local state so the box stays responsive; the URL follows.
  const [q, setQ] = useState(params.get("q") ?? "");
  const asked = params.get("f") ?? "";
  const f =
    filters.some((x) => x.id === asked) ||
    (moreFilters as readonly string[]).includes(asked)
      ? asked
      : "all";

  const receipts = useReceipts();
  const { isStarred } = useStars();
  const { t, lang } = useT();
  const filterLabel = (id: (typeof filters)[number]["id"]) =>
    id === "all"
      ? t.library.all
      : id === "starred"
        ? `⭐ ${t.nav.starred}`
        : id === "receipts"
          ? `🧾 ${t.library.receipts}`
        : `${groups.find((g) => g.id === id)!.emoji} ${groupText(groups.find((g) => g.id === id)!, lang).name}`;

  function update(next: { q?: string; f?: string }) {
    const p = new URLSearchParams(params);
    // A new search starts every group on page 1.
    for (const spec of [...Object.values(GROUP_PAGE_SPECS), RECEIPT_SPEC])
      p.delete(paramNames(spec).page);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== "all") p.set(k, v);
      else p.delete(k);
    }
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  // Read the clock only when there are items to compare.
  const today = receipts.length > 0 ? todayIso() : "";
  const items = allItems(receipts)
    .filter(
      (i) =>
        f !== "receipts" &&
        matchesQuery(i, q) &&
        (f === "all" ||
          (f === "starred"
            ? isStarred(i)
            : f === "expiring"
              ? warrantyStage(i.date, i.guaranteeEnds, today) === "soon"
              : itemGroup(i) === f)),
    )
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  // Each group pages on its own (see GROUP_PAGE_SPECS).
  const sections = groups
    .map((g) => ({ ...g, items: items.filter((i) => itemGroup(i) === g.id) }))
    .filter((g) => g.items.length > 0);
  // Receipts whose store, or any of whose items, match the search.
  const foundReceipts =
    f === "all" || f === "receipts"
      ? receipts
          .filter(
            (r) =>
              q.trim() === "" ||
              chainName(r.store).toLowerCase().includes(q.trim().toLowerCase()) ||
              allItems([r]).some((i) => matchesQuery(i, q)),
          )
          .sort((a, b) => b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt))
      : [];
  const more = (moreFilters as readonly string[]).includes(f) ? f : "";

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
          <select
            value={more}
            onChange={(e) => update({ f: e.target.value || "all" })}
            aria-label={t.library.more}
            className={`rounded-full border-0 py-1 pr-7 pl-3 text-sm ${
              more
                ? "bg-emerald-600 text-white"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
            }`}
          >
            <option value="">{t.library.more}</option>
            <option value="expiring">⚠️ {t.library.expiring}</option>
          </select>
        </div>
      </div>

      {sections.length === 0 && foundReceipts.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400">
          {receipts.length === 0
            ? t.library.noReceipts
            : f === "starred" && q === ""
              ? t.library.noStarred
              : f === "expiring" && q === ""
                ? t.library.noExpiring
              : t.library.noMatch}
        </section>
      ) : (
        <div id="library-results" className="flex flex-col gap-6">
          {sections.map((g) => (
            <LibraryGroup key={g.id} group={g.id} items={g.items} />
          ))}
          {foundReceipts.length > 0 && <LibraryReceipts receipts={foundReceipts} />}
        </div>
      )}
    </>
  );
}

// One group's card: header with the group's full count and total, then the
// current page of its items and its own pager.
function LibraryGroup({
  group,
  items,
}: {
  group: GroupId;
  items: ReturnType<typeof allItems>;
}) {
  const { fmt, rates } = useMoney();
  const { t, lang } = useT();
  const g = groups.find((x) => x.id === group)!;
  const anchor = `library-${group}`;
  const pager = usePagination(items.length, GROUP_PAGE_SPECS[group], anchor);

  return (
    <section
      id={anchor}
      className="scroll-mt-20 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">
          {g.emoji} {groupText(g, lang).name}{" "}
          <span className="font-normal text-stone-500">
            · {t.itemsShort(items.length)}
          </span>
        </h2>
        <span className="text-xl font-bold">
          {fmt(items.reduce((s, i) => s + toHuf(i, rates), 0))}
        </span>
      </div>
      <div className="mt-2">
        <ItemList items={pager.slice(items)} />
      </div>
      <Pagination p={pager} />
    </section>
  );
}

// Matching receipts, newest first, each a link to its page; own pager.
function LibraryReceipts({ receipts }: { receipts: SavedReceipt[] }) {
  const { fmt } = useMoney();
  const { t, lang } = useT();
  const anchor = "library-receipts";
  const pager = usePagination(receipts.length, RECEIPT_SPEC, anchor);
  return (
    <section
      id={anchor}
      className="scroll-mt-20 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
    >
      <h2 className="font-semibold">
        🧾 {t.library.receipts}{" "}
        <span className="font-normal text-stone-500">
          · {t.library.receiptsCount(receipts.length)}
        </span>
      </h2>
      <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-800">
        {pager.slice(receipts).map((r) => {
          const shown = chainName(r.store);
          return (
            <li key={r.id}>
              <Link
                href={`/receipts/${encodeURIComponent(r.id)}`}
                className="flex items-center justify-between gap-4 rounded-lg px-1 py-2 text-sm hover:bg-stone-50 dark:hover:bg-stone-800/60"
              >
                <span className="min-w-0">
                  <span
                    className="block truncate font-medium"
                    title={shown !== r.store ? r.store : undefined}
                  >
                    {shown}
                  </span>
                  <span className="text-xs text-stone-500">
                    {fmtDate(r.date, lang)} · {t.items(r.lines.length)}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {fmt(r.total, r.currency)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Pagination p={pager} />
    </section>
  );
}
