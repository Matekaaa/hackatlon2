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
    "text-label hover:bg-fill-2";

  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
        bare ? "" : "mt-3 border-t border-sep pt-3"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3 text-sm text-label-2">
        <span className="tabular-nums">
          {t.pager.showing(p.start + 1, p.end, p.total)}
        </span>
        <label className="flex items-center gap-2">
          <span>{t.pager.perPage}</span>
          <select
            value={p.per}
            onChange={(e) => p.setPer(Number(e.target.value))}
            className="rounded-[10px] bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint px-2 py-1 text-label"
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
          <span className="px-2 text-sm tabular-nums text-label-2 sm:hidden dark:text-label-3">
            {p.page} / {p.pages}
          </span>
          <span className="hidden items-center gap-1 sm:flex">
            {pageWindow(p.page, p.pages).map((n, i) =>
              n === null ? (
                <span key={`gap-${i}`} className="px-1 text-label-3">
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
                      ? "bg-label font-medium text-ground"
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
