"use client";

import { useT } from "./useT";
import type { PaginationState } from "./usePagination";
import { pageWindow } from "@/lib/pagination";

// The bar under a list: "1–25 of 140", a page-size picker, and page buttons.
// Hidden when the whole list fits in the smallest page size.
// `bare` drops the divider, for when the bar sits in its own card.
export default function Pagination({
  p,
  bare = false,
}: {
  p: PaginationState;
  bare?: boolean;
}) {
  const { t } = useT();
  if (p.total <= p.options[0]) return null;

  const btn =
    "min-w-9 rounded-lg px-2.5 py-1.5 text-sm tabular-nums transition disabled:opacity-30";
  const idle =
    "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800";

  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
        bare ? "" : "mt-3 border-t border-stone-100 pt-3 dark:border-stone-800"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3 text-sm text-stone-500">
        <span className="tabular-nums">
          {t.pager.showing(p.start + 1, p.end, p.total)}
        </span>
        <label className="flex items-center gap-2">
          <span>{t.pager.perPage}</span>
          <select
            value={p.per}
            onChange={(e) => p.setPer(Number(e.target.value))}
            className="rounded-md border border-stone-200 bg-transparent px-2 py-1 text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
          >
            {p.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
      </div>

      {p.pages > 1 && (
        <nav
          aria-label={t.pager.nav}
          className="flex items-center justify-center gap-1 sm:justify-end"
        >
          <button
            onClick={() => p.setPage(p.page - 1)}
            disabled={p.page === 1}
            aria-label={t.pager.prev}
            className={`${btn} ${idle}`}
          >
            ‹
          </button>
          {/* Phones: "3 / 9". Wider screens: numbered buttons. */}
          <span className="px-2 text-sm tabular-nums text-stone-600 sm:hidden dark:text-stone-400">
            {p.page} / {p.pages}
          </span>
          <span className="hidden items-center gap-1 sm:flex">
            {pageWindow(p.page, p.pages).map((n, i) =>
              n === null ? (
                <span key={`gap-${i}`} className="px-1 text-stone-400">
                  …
                </span>
              ) : (
                <button
                  key={n}
                  onClick={() => p.setPage(n)}
                  aria-label={t.pager.page(n)}
                  aria-current={n === p.page ? "page" : undefined}
                  className={`${btn} ${
                    n === p.page
                      ? "bg-emerald-600 font-medium text-white"
                      : idle
                  }`}
                >
                  {n}
                </button>
              ),
            )}
          </span>
          <button
            onClick={() => p.setPage(p.page + 1)}
            disabled={p.page === p.pages}
            aria-label={t.pager.next}
            className={`${btn} ${idle}`}
          >
            ›
          </button>
        </nav>
      )}
    </div>
  );
}
