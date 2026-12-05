"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useT } from "./useT";
import { naturalDir, readSort, sortParams, SORT_KEYS, type Sort, type SortKey } from "@/lib/sorting";

// The sort order of the item lists on this page, read from the URL.
export function useSort(): Sort {
  const params = useSearchParams();
  return readSort((n) => params.get(n));
}

// "Sort by Name ▾ · ↑ A–Z": a field and a direction toggle, as tinted text
// rather than pills so they don't look like the filter buttons. Changing either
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
        <span className="text-label-2">{t.sort.label}</span>
        <select
          value={sort.key}
          onChange={(e) => {
            const key = e.target.value as SortKey;
            write({ key, dir: naturalDir[key] });
          }}
          className="cursor-pointer rounded-md bg-transparent py-1 font-medium text-tint outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tint"
        >
          {SORT_KEYS.map((k) => (
            <option key={k} value={k}>
              {t.sort.keys[k]}
            </option>
          ))}
        </select>
      </label>
      <span aria-hidden className="text-label-3">·</span>
      <button
        onClick={() => write({ ...sort, dir: sort.dir === "asc" ? "desc" : "asc" })}
        aria-label={`${t.sort.dirLabel}: ${dirLabel}`}
        title={t.sort.flip}
        className="flex items-center gap-1 rounded-md py-1 font-medium whitespace-nowrap text-tint underline-offset-4 hover:underline"
      >
        <span aria-hidden>{sort.dir === "asc" ? "↑" : "↓"}</span>
        {dirLabel}
      </button>
    </div>
  );
}
