"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { readPaging, type PageSpec } from "@/lib/pagination";

// Phones (below Tailwind's sm breakpoint) default every list to its smallest
// page size, so a page fits on a small screen without endless scrolling.
const SMALL = "(max-width: 639px)";
function subscribeSmall(cb: () => void) {
  const mq = window.matchMedia(SMALL);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
export function useSmallScreen() {
  return useSyncExternalStore(
    subscribeSmall,
    () => window.matchMedia(SMALL).matches,
    () => false,
  );
}

// Paging state for one list, read from and written to the URL.
// `anchor` is the id of the list's element, scrolled into view on page change.
export function usePagination(total: number, baseSpec: PageSpec, anchor?: string) {
  const small = useSmallScreen();
  const spec: PageSpec = small ? { ...baseSpec, fallback: baseSpec.options[0] } : baseSpec;
  const params = useSearchParams();
  const pathname = usePathname();
  const paging = readPaging((n) => params.get(n), spec, total);

  // Native replaceState changes the address bar at once (Next.js syncs
  // useSearchParams with it), so two pagers on one page fixing their params
  // in the same render build on each other instead of one undoing the other.
  function write(next: Record<string, string | null>) {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(next)) {
      if (v == null) p.delete(k);
      else p.set(k, v);
    }
    const s = p.toString();
    window.history.replaceState(null, "", s ? `${pathname}?${s}` : pathname);
  }

  // Put a hand-typed or out-of-range value in the address bar right.
  const { perNeedsFix, pageNeedsFix, names, perParam, pageParam } = paging;
  useEffect(() => {
    if (!perNeedsFix && !pageNeedsFix) return;
    const next: Record<string, string | null> = {};
    if (perNeedsFix) next[names.per] = perParam;
    if (pageNeedsFix) next[names.page] = pageParam;
    write(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perNeedsFix, pageNeedsFix, perParam, pageParam]);

  function scrollToList() {
    if (anchor) {
      document
        .getElementById(anchor)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return {
    ...paging,
    slice: <T,>(list: T[]) => list.slice(paging.start, paging.end),
    setPage(n: number) {
      const page = Math.min(Math.max(1, n), paging.pages);
      write({ [names.page]: page === 1 ? null : String(page) });
      scrollToList();
    },
    setPer(n: number) {
      if (!paging.options.includes(n)) return;
      write({
        [names.per]: n === spec.fallback ? null : String(n),
        [names.page]: null,
      });
    },
  };
}

export type PaginationState = ReturnType<typeof usePagination>;
