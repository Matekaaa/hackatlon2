"use client";

import { returnWindow } from "@/lib/claim";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import ItemList from "./ItemList";
import { useRecalledKeys } from "./useRecalls";
import FilterMenu, { filterLabel } from "./FilterMenu";
import ReceiptStar from "./ReceiptStar";
import { useReceiptStars } from "./useReceiptStars";
import SortControl, { useSort } from "./SortControl";
import {
  CAT,
  NARROW_TOKENS,
  parseFilters,
  splitFilters,
  toggleToken,
} from "@/lib/libraryFilters";
import { sortItems, type Sort } from "@/lib/sorting";
import { convert, FALLBACK_RATES, type Rates } from "@/lib/currency";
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
  itemKey,
  todayIso,
  toHuf,
} from "@/lib/spending";
import { useHydrated, usePriceWatch, useReceipts, type SavedReceipt } from "@/lib/store";
import { useStars } from "./useStars";
import EmptyActions from "./EmptyActions";
import { InsuranceBar, InsuranceIntro, InsuranceStart, keyOf } from "./InsurancePdf";

// The chips, in order: "All" clears every filter; Consumables, Valuables and
// Receipts are scope filters (OR); Starred narrows (AND). The rest are in the
// "More filters" menu. See src/lib/libraryFilters.ts for how they combine.
// "service" (Services & fees) only shows when it is selected or has items.
const scopeChips = ["consumable", "valuable", "service", "receipts"] as const;

// Matching receipts page on their own, like each item group.
const RECEIPT_SPEC = { ...PAGE_SPECS.receipts, key: "b" };

// Query (q) and filters (f, repeatable) live in the URL, so other pages can
// link to a filtered view, e.g. /library?f=starred.
export default function LibrarySearch() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // Typed text is local state so the box stays responsive; the URL follows.
  const [q, setQ] = useState(params.get("q") ?? "");
  const tokens = parseFilters(params.getAll("f"));
  const fl = splitFilters(tokens);
  const scopeOn = fl.groups.size + fl.cats.size > 0;

  const receipts = useReceipts();
  const hydrated = useHydrated();
  const { isStarred } = useStars();
  const receiptStars = useReceiptStars();
  const priceWatch = usePriceWatch();
  const { t, lang } = useT();
  const { rates } = useMoney();
  const sort = useSort();
  // Picking items for the insurance PDF (idea #42): off, or the keys ticked.
  const [insure, setInsure] = useState<string[] | null>(null);
  const select =
    insure == null
      ? undefined
      : {
          selected: insure,
          toggle: (k: string) =>
            setInsure((p) => (p == null ? p : p.includes(k) ? p.filter((x) => x !== k) : [...p, k])),
        };
  const chipLabel = (token: string) =>
    token === "starred"
      ? `${t.nav.starred}`
      : token === "receipts"
        ? `${t.library.receipts}`
        : groupText(groups.find((g) => g.id === token)!, lang).name;

  function update(next: { q?: string; f?: string[] }) {
    const p = new URLSearchParams(params);
    // A new search or filter starts every list on page 1.
    for (const spec of [...Object.values(GROUP_PAGE_SPECS), RECEIPT_SPEC])
      p.delete(paramNames(spec).page);
    if (next.q !== undefined) {
      if (next.q) p.set("q", next.q);
      else p.delete("q");
    }
    if (next.f) {
      p.delete("f");
      for (const v of next.f) p.append("f", v);
    }
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }
  const toggle = (token: string) => update({ f: toggleToken(tokens, token) });

  // Read the clock only when there are items to compare.
  const today = receipts.length > 0 ? todayIso() : "";
  // "Price watched": its price is followed, because it is starred or was set
  // to "Watch price" by hand (the same lines the price drop check follows).
  const priceWatched = (i: ReturnType<typeof allItems>[number]) =>
    isStarred(i) || priceWatch.includes(itemKey(i.receiptId!, i.index!));
  const recalledKeys = useRecalledKeys();
  const isRecalled = (i: ReturnType<typeof allItems>[number]) =>
    recalledKeys.has(itemKey(i.receiptId!, i.index!));
  // "Returnable": an online order still inside its return period, the items
  // that carry the ↩ chip (products, not the delivery fee; the expired week
  // does not count).
  const canReturn = (i: ReturnType<typeof allItems>[number]) => {
    if (!i.guaranteeEnds) return false;
    const w = returnWindow(i.deliveredOn || i.receiptDeliveredOn, today);
    return w != null && w.level !== "expired";
  };
  // Scope: sections to show (OR). Narrowing: Starred / expiring / watched (AND).
  const narrowOk = (i: ReturnType<typeof allItems>[number]) =>
    (!fl.starred || isStarred(i)) &&
    (!fl.expiring || warrantyStage(i.date, i.guaranteeEnds, today) === "soon") &&
    (!fl.watched || priceWatched(i)) &&
    (!fl.recalled || isRecalled(i)) &&
    (!fl.used || !!i.used) &&
    (!fl.returnable || canReturn(i));
  const hasService = allItems(receipts).some((i) => itemGroup(i) === "service");
  // Only "Receipts" selected: the items stay hidden, just the receipts show.
  const showItems = scopeOn || !fl.receipts;
  const items = showItems
    ? sortItems(
        allItems(receipts).filter(
          (i) =>
            matchesQuery(i, q) &&
            narrowOk(i) &&
            (!scopeOn || fl.groups.has(itemGroup(i)) || fl.cats.has(i.category)),
        ),
        sort,
        lang,
        rates,
      )
    : [];
  // Each group pages on its own (see GROUP_PAGE_SPECS).
  const sections = groups
    .map((g) => ({ ...g, items: items.filter((i) => itemGroup(i) === g.id) }))
    .filter((g) => g.items.length > 0);
  // Receipts show when selected, or when nothing but Starred narrows the view.
  // A receipt needs an item that matches the search (store or product). Starred
  // means the receipt itself is starred, not that it holds starred items;
  // "expiring soon" and "price watched" keep meaning an item on it does so.
  const showReceipts = fl.receipts || (!scopeOn && !fl.expiring && !fl.watched && !fl.recalled && !fl.used && !fl.returnable);
  const foundReceipts = showReceipts
    ? receipts
        .filter(
          (r) =>
            (!fl.starred || receiptStars.isStarred(r)) &&
            allItems([r]).some(
              (i) =>
                matchesQuery(i, q) &&
                (!fl.expiring || warrantyStage(i.date, i.guaranteeEnds, today) === "soon") &&
                (!fl.watched || priceWatched(i)) &&
                (!fl.recalled || isRecalled(i)) &&
                (!fl.used || !!i.used) &&
                (!fl.returnable || canReturn(i)),
            ),
        )
        .sort(receiptOrder(sort, lang, rates))
    : [];

  // "Showing Consumables or Fashion, only Starred" once filters are combined.
  const scopeNames = tokens
    .filter((x) => !(NARROW_TOKENS as readonly string[]).includes(x))
    .map((x) => (x.startsWith(CAT) ? filterLabel(x, t, lang) : chipLabel(x)));
  const narrowNames = tokens
    .filter((x) => (NARROW_TOKENS as readonly string[]).includes(x))
    .map((x) => (x === "starred" ? chipLabel(x) : filterLabel(x, t, lang)));
  const summary =
    tokens.length > 1
      ? t.library.summary(scopeNames.join(` ${t.library.or} `), narrowNames.join(` ${t.library.and} `))
      : "";
  // Selected menu entries show as removable chips beside the menu button.
  const menuChips = tokens.filter((x) => x === "expiring" || x === "watched" || x === "recalled" || x === "used" || x === "returnable" || x.startsWith(CAT));

  const chip = (on: boolean) =>
    `pressable inline-flex min-h-8 items-center rounded-full px-3.5 text-subhead transition-colors ${
      on ? "bg-label text-ground" : "bg-fill text-label hover:bg-fill-2"
    }`;

  if (receipts.length === 0 && !hydrated) {
    return <p className="text-label-2">{t.sync.loading}</p>;
  }

  // No receipts: nothing to search, filter or sort, only the way to add one.
  if (receipts.length === 0) return <EmptyActions />;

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
          className="rounded-[14px] bg-cell shadow-card px-4 py-2 outline-none placeholder:text-label-3 focus-visible:ring-2 focus-visible:ring-tint"
        />
        <div
          className="relative flex flex-wrap items-center gap-2"
          role="group"
          aria-label={t.library.filterLabel}
        >
          <button
            onClick={() => update({ f: [] })}
            aria-pressed={tokens.length === 0}
            className={chip(tokens.length === 0)}
          >
            {t.library.all}
          </button>
          {scopeChips.filter((x) => x !== "service" || tokens.includes(x) || hasService).map((x) => (
            <button
              key={x}
              onClick={() => toggle(x)}
              aria-pressed={tokens.includes(x)}
              className={chip(tokens.includes(x))}
            >
              {chipLabel(x)}
            </button>
          ))}
          <span aria-hidden className="mx-0.5 hidden h-5 w-px bg-sep sm:block" />
          <button
            onClick={() => toggle("starred")}
            aria-pressed={fl.starred}
            className={chip(fl.starred)}
          >
            {chipLabel("starred")}
          </button>
          <FilterMenu selected={tokens} onToggle={toggle} />
          {menuChips.map((x) => (
            <button
              key={x}
              onClick={() => toggle(x)}
              aria-label={t.library.removeFilter(filterLabel(x, t, lang))}
              title={t.library.removeFilter(filterLabel(x, t, lang))}
              className="pressable inline-flex min-h-8 items-center gap-1.5 rounded-full bg-label px-3.5 text-subhead text-ground"
            >
              {filterLabel(x, t, lang)}
              <span aria-hidden className="text-xs opacity-80">
                ×
              </span>
            </button>
          ))}
        </div>
        {summary && <p className="text-xs text-label-2">{summary}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {insure == null ? <InsuranceStart onClick={() => setInsure([])} /> : <span />}
          <SortControl />
        </div>
        {insure != null && (
          <InsuranceIntro picked={insure} shown={items.map(keyOf)} onChange={setInsure} />
        )}
      </div>

      {sections.length === 0 && foundReceipts.length === 0 ? (
        <section className="rounded-[18px] bg-cell p-10 text-center text-label-2 shadow-card">
          {tokens.join() === "starred" && q === ""
              ? t.library.noStarred
              : tokens.join() === "expiring" && q === ""
                ? t.library.noExpiring
                : tokens.join() === "watched" && q === ""
                  ? t.library.noWatched
                  : tokens.join() === "recalled" && q === ""
                    ? t.library.noRecalled
                    : tokens.join() === "used" && q === ""
                      ? t.library.noUsed
                      : tokens.join() === "returnable" && q === ""
                        ? t.library.noReturnable
                        : t.library.noMatch}
        </section>
      ) : (
        <div id="library-results" className="flex flex-col gap-6">
          {sections.map((g) => (
            <LibraryGroup key={g.id} group={g.id} items={g.items} select={select} />
          ))}
          {foundReceipts.length > 0 && insure == null && <LibraryReceipts receipts={foundReceipts} />}
        </div>
      )}
      {insure != null && (
        <InsuranceBar
          picked={insure}
          order={(list) => sortItems(list, sort, lang, rates)}
          onCancel={() => setInsure(null)}
        />
      )}
    </>
  );
}

// One group's card: header with the group's full count and total, then the
// current page of its items and its own pager.
function LibraryGroup({
  group,
  items,
  select,
}: {
  group: GroupId;
  items: ReturnType<typeof allItems>;
  select?: { selected: string[]; toggle: (key: string) => void };
}) {
  const { fmt, rates } = useMoney();
  const { t, lang } = useT();
  const g = groups.find((x) => x.id === group)!;
  const anchor = `library-${group}`;
  const pager = usePagination(items.length, GROUP_PAGE_SPECS[group], anchor);

  return (
    <section
      id={anchor}
      className="scroll-mt-20 rounded-[18px] bg-cell shadow-card p-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">
          {groupText(g, lang).name}{" "}
          <span className="font-normal text-label-2">
            · {t.itemsShort(items.length)}
          </span>
        </h2>
        <span className="text-xl font-semibold">
          {fmt(items.reduce((s, i) => s + toHuf(i, rates), 0))}
        </span>
      </div>
      <div className="mt-2">
        <ItemList items={pager.slice(items)} select={select} />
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
      className="scroll-mt-20 rounded-[18px] bg-cell shadow-card p-5"
    >
      <h2 className="font-semibold">
        {t.library.receipts}{" "}
        <span className="font-normal text-label-2">
          · {t.library.receiptsCount(receipts.length)}
        </span>
      </h2>
      <ul className="mt-2 divide-y divide-sep/70">
        {pager.slice(receipts).map((r) => {
          const shown = chainName(r.store);
          return (
            <li key={r.id} className="flex items-center gap-2">
              <ReceiptStar receipt={r} />
              <Link
                href={`/receipts/${encodeURIComponent(r.id)}`}
                className="flex min-w-0 flex-1 items-center justify-between gap-4 rounded-lg px-1 py-2 text-sm hover:bg-fill/60"
              >
                <span className="min-w-0">
                  <span
                    className="block truncate font-medium"
                    title={shown !== r.store ? r.store : undefined}
                  >
                    {shown}
                  </span>
                  <span className="text-xs text-label-2">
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

// Receipts follow the item sort: name and store by chain name, price by
// total, date by purchase date (then when they were added).
function receiptOrder(sort: Sort, lang: "en" | "hu", rates: Rates | null) {
  const collator = new Intl.Collator(lang, { sensitivity: "base" });
  const sign = sort.dir === "asc" ? 1 : -1;
  const huf = (r: SavedReceipt) => convert(r.total, r.currency, "HUF", rates ?? FALLBACK_RATES);
  const newest = (a: SavedReceipt, b: SavedReceipt) =>
    b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt);
  return (a: SavedReceipt, b: SavedReceipt) =>
    sign *
      (sort.key === "price"
        ? huf(a) - huf(b)
        : sort.key === "date"
          ? -newest(a, b)
          : collator.compare(chainName(a.store), chainName(b.store))) || newest(a, b);
}
