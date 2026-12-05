"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useT } from "./useT";
import { naturalDir, readSort, sortParams, SORT_KEYS, type Sort, type SortKey } from "@/lib/sorting";

// The sort order of the item lists on this page, read from the URL.
export function useSort(): Sort {
  const params = useSearchParams();
  return readSort((n) => params.get(n));
}

// "Sort by [Name ▾] [↑ A–Z]": a field and a direction toggle. Changing either
// goes back to the first page of every list on the page.
export default function SortControl() {
  const params = useSearchParams();
  const pathname = usePathname();
  const { t } = useT();
  const sort = readSort((n) => params.get(n));

  function write(next: Sort) {
    const p = new URLSearchParams(window.location.search);
    for (const k of [...p.keys()]) if (k.endsWith("page")) p.delete(k);
    for (const [k, v] of Object.entries(sortParams(next))) {
      if (v == null) p.delete(k);
      else p.set(k, v);
    }
    const s = p.toString();
    window.history.replaceState(null, "", s ? `${pathname}?${s}` : pathname);
  }

  const dirLabel = t.sort.dir[sort.key][sort.dir];
  return (
    <div className="flex items-center gap-2 text-sm">
      <label className="flex items-center gap-2">
        <span className="text-stone-500">{t.sort.label}</span>
        <select
          value={sort.key}
          onChange={(e) => {
            const key = e.target.value as SortKey;
            write({ key, dir: naturalDir[key] });
          }}
          className="rounded-md border border-stone-200 bg-transparent px-2 py-1 text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
        >
          {SORT_KEYS.map((k) => (
            <option key={k} value={k}>
              {t.sort.keys[k]}
            </option>
          ))}
        </select>
      </label>
      <button
        onClick={() => write({ ...sort, dir: sort.dir === "asc" ? "desc" : "asc" })}
        aria-label={`${t.sort.dirLabel}: ${dirLabel}`}
        title={t.sort.flip}
        className="flex items-center gap-1 rounded-md border border-stone-200 px-2 py-1 whitespace-nowrap text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
      >
        <span aria-hidden>{sort.dir === "asc" ? "↑" : "↓"}</span>
        {dirLabel}
      </button>
    </div>
  );
}
