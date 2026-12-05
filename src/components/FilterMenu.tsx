"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "./useT";
import { categoriesIn, getCategory, groups } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { CAT } from "@/lib/libraryFilters";

// The "More filters" menu: a multi-select list that stays open while you pick,
// and closes from its own button (which then says so), outside clicks or Esc.
//
// Order is fixed: filters like "Warranty expiring soon" first, then a line,
// then the categories, with a line between the consumable and valuable ones.
// Categories ALWAYS stay at the bottom; put any new filter above them.
export default function FilterMenu({
  selected,
  onToggle,
}: {
  selected: string[];
  onToggle: (token: string) => void;
}) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const row = (token: string, label: string) => {
    const on = selected.includes(token);
    return (
      <li key={token}>
        <button
          role="menuitemcheckbox"
          aria-checked={on}
          onClick={() => onToggle(token)}
          className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition ${
            on
              ? "bg-emerald-50 font-medium text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100"
              : "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          }`}
        >
          <span
            aria-hidden
            className={`grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${
              on
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-stone-300 dark:border-stone-600"
            }`}
          >
            {on ? "✓" : ""}
          </span>
          <span className="min-w-0 flex-1">{label}</span>
        </button>
      </li>
    );
  };
  // A line across the whole menu, edge to edge.
  const line = (key: string) => (
    <li
      key={key}
      role="separator"
      className="my-1 h-px w-full bg-stone-200 dark:bg-stone-700"
    />
  );

  return (
    <span ref={wrap} className="sm:relative">
      <button
        ref={button}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
      >
        {open ? t.library.closeFilters : t.library.more}
        <span aria-hidden className="text-xs">
          {open ? "▴" : "▾"}
        </span>
      </button>
      {open && (
        <ul
          role="menu"
          aria-label={t.library.more}
          className="absolute top-full right-0 left-0 z-20 mt-2 max-h-[min(30rem,70vh)] overflow-y-auto rounded-xl border border-stone-200 bg-white py-1 shadow-lg sm:right-auto sm:w-72 dark:border-stone-700 dark:bg-stone-900"
        >
          {row("expiring", `⚠️ ${t.library.expiring}`)}
          {row("watched", `👁 ${t.library.watched}`)}
          {groups.map((g) => [
            line(`line-${g.id}`),
            ...categoriesIn(g.id).map((c) =>
              row(`${CAT}${c.slug}`, `${c.emoji} ${categoryText(c, lang).name}`),
            ),
          ])}
        </ul>
      )}
    </span>
  );
}

// The label a selected "More filters" entry shows on its removable chip.
export function filterLabel(token: string, t: ReturnType<typeof useT>["t"], lang: "en" | "hu") {
  if (token === "expiring") return `⚠️ ${t.library.expiring}`;
  if (token === "watched") return `👁 ${t.library.watched}`;
  if (token.startsWith(CAT)) {
    const c = getCategory(token.slice(CAT.length));
    return c ? `${c.emoji} ${categoryText(c, lang).name}` : token;
  }
  return token;
}
