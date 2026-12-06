// Paging rules shared by every list in the main area (not the sidebar).
// The page and page size live in the URL (e.g. ?page=2&per=50), so a list
// can be shared or reloaded. Anything typed into the address bar is checked:
// the page size must be one of the list's own options (never above
// MAX_PER_PAGE), and the page is clamped to the pages that exist.

import type { GroupId } from "./categories";

export const MAX_PER_PAGE = 100;

export type PageSpec = {
  key: string; // prefix for the URL params, so two lists on one page don't clash
  options: readonly number[]; // page sizes offered, smallest first
  fallback: number; // default page size; must be one of `options`
};

// Page sizes per kind of list. Rows with more on them get smaller pages. Default: the middle option
// (the lower of the two middle ones), except one per page when scanning.
export const PAGE_SPECS = {
  // Plain item rows (details only open on click).
  items: { key: "", options: [5, 10, 25], fallback: 10 },
  // Warranty rows carry badges and dates.
  warranties: { key: "", options: [5, 10, 25], fallback: 10 },
  expiredWarranties: { key: "x", options: [5, 10, 25], fallback: 10 },
  // Return periods and guarantees running out (Warranties page): 2-3 at a time.
  expiringSoon: { key: "rw", options: [2, 3], fallback: 3 },
  // The review editor: every row has a dropdown and a delete button.
  review: { key: "r", options: [5, 10, 20, 40], fallback: 10 },
  // A batch of scanned receipts: each one is a whole card (photo, summary,
  // editor), so pages stay very small. One per page by default.
  scanQueue: { key: "s", options: [1, 2, 3], fallback: 1 },
  scanAdded: { key: "a", options: [1, 2, 3], fallback: 1 },
  // E-receipt emails found in Gmail.
  gmail: { key: "g", options: [5, 7, 10], fallback: 5 },
  // Recall cards are tall (photo, details, buttons), so pages are tiny.
  recalls: { key: "", options: [3, 4, 5], fallback: 5 },
  // The receipts ledger: icon, badges and a menu on every row.
  receipts: { key: "", options: [5, 10, 20], fallback: 10 },
} satisfies Record<string, PageSpec>;

// Lists split into Consumables and Valuables (library, scan result) page
// each group on its own, so one group's size never turns on the other's pager.
export const GROUP_PAGE_SPECS = {
  consumable: { ...PAGE_SPECS.items, key: "c" },
  valuable: { ...PAGE_SPECS.items, key: "v" },
  service: { ...PAGE_SPECS.items, key: "sv" },
} satisfies Record<GroupId, PageSpec>;

// The same list shown more than once on a page (e.g. one per receipt card)
// needs its own params per copy: slot 0 keeps the plain key, then "2c", "3c"…
export const inSlot = (spec: PageSpec, slot: number): PageSpec =>
  slot === 0 ? spec : { ...spec, key: `${slot + 1}${spec.key}` };

export const paramNames = (spec: PageSpec) => ({
  page: `${spec.key}page`,
  per: `${spec.key}per`,
});

// Whole positive number of at most 6 digits, else null.
function parseSmallInt(raw: string | null) {
  if (raw == null || !/^\d{1,6}$/.test(raw)) return null;
  const n = Number(raw);
  return n > 0 ? n : null;
}

export function readPaging(
  get: (name: string) => string | null,
  spec: PageSpec,
  total: number,
) {
  const names = paramNames(spec);
  const options = spec.options.filter((o) => o <= MAX_PER_PAGE);
  const rawPer = get(names.per);
  const rawPage = get(names.page);

  const asked = parseSmallInt(rawPer);
  const per = asked != null && options.includes(asked) ? asked : spec.fallback;
  const pages = Math.max(1, Math.ceil(total / per));
  const askedPage = parseSmallInt(rawPage) ?? 1;
  const page = Math.min(Math.max(1, askedPage), pages);
  const start = (page - 1) * per;

  // The canonical URL leaves out defaults.
  const perParam = per === spec.fallback ? null : String(per);
  const pageParam = page === 1 ? null : String(page);
  return {
    per,
    page,
    pages,
    total,
    start,
    end: Math.min(start + per, total),
    options,
    names,
    perParam,
    pageParam,
    // The size is wrong whatever the list holds; the page can only be judged
    // once the list has loaded (it is empty while the browser data loads).
    perNeedsFix: rawPer !== perParam,
    pageNeedsFix: total > 0 && rawPage !== pageParam,
  };
}

export type Paging = ReturnType<typeof readPaging>;

// Page numbers to show: first, last, and a window around the current page,
// with null where pages are skipped.
export function pageWindow(page: number, pages: number, radius = 1) {
  const out: (number | null)[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= radius) out.push(p);
    else if (out[out.length - 1] !== null) out.push(null);
  }
  return out;
}
