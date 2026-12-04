"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { allItems, matchesQuery, warrantyByCategory } from "@/lib/spending";
import { capCount } from "@/lib/format";
import { useReceipts } from "@/lib/store";
import { categoryText, fmtDate, itemName } from "@/lib/i18n";
import { useT } from "./useT";

// "Warranties" in the sidebar: an Active and an Expired group, each listing
// categories, plus a product search that lists matching products under them.
export default function WarrantyNav({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const groups = warrantyByCategory(allItems(useReceipts()));
  const { t, lang } = useT();
  const statuses = [
    { id: "active", title: t.warranty.active, expired: false },
    { id: "expired", title: t.warranty.expired, expired: true },
  ];
  const [query, setQuery] = useState("");
  const pathname = usePathname();

  if (groups.length === 0) {
    return (
      <p className="px-3 py-2 text-sm text-stone-500">{t.warranty.navNone}</p>
    );
  }

  const q = query.trim();
  const sections = statuses.map((st) => ({
    ...st,
    rows: groups
      .map((g) => ({
        category: g.category,
        matches: g.items.filter(
          (i) => i.expired === st.expired && matchesQuery(i, q),
        ),
      }))
      .filter((g) => g.matches.length > 0),
  }));
  const nothingFound = q !== "" && sections.every((x) => x.rows.length === 0);

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.warranty.placeholder}
        aria-label={t.warranty.searchLabel}
        className="mx-1 mb-1 rounded-lg border border-stone-200 bg-transparent px-3 py-1.5 text-sm outline-none placeholder:text-stone-400 focus:border-emerald-500 dark:border-stone-700"
      />
      {nothingFound && (
        <p className="px-3 py-2 text-sm text-stone-500">{t.warranty.noMatch}</p>
      )}
      {sections
        .filter((st) => st.rows.length > 0)
        .map((st) => (
          <div key={st.id} className="flex flex-col gap-1">
            <p
              className={`mt-1 px-3 text-xs font-medium ${
                st.expired
                  ? "text-red-600 dark:text-red-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {st.title}
            </p>
            {st.rows.map(({ category: c, matches }) => {
              const key = `${st.id}:${c.slug}`;
              const href = `/warranties/${c.slug}`;
              return (
                <div key={key}>
                  <div
                    className={`flex items-center rounded-lg text-sm transition ${
                      pathname === href
                        ? "bg-emerald-100 font-medium text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100"
                        : "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                    }`}
                  >
                    <Link
                      href={href}
                      onClick={onNavigate}
                      className="flex flex-1 items-center gap-2 px-3 py-2"
                    >
                      <span>{c.emoji}</span>
                      <span className="flex-1">{categoryText(c, lang).name}</span>
                      <span
                        title={t.warranty.countTitle(matches.length, st.expired)}
                        className="shrink-0 rounded-full bg-stone-100 px-2 text-xs whitespace-nowrap text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                      >
                        {capCount(matches.length)}
                      </span>
                    </Link>
                  </div>
                  {q !== "" && (
                    <ul className="mb-1 ml-7 border-l border-stone-200 dark:border-stone-700">
                      {matches.map((i, k) => (
                        <li key={k}>
                          <Link
                            href={href}
                            onClick={onNavigate}
                            className={`block rounded-r-lg py-1 pr-2 pl-3 text-xs hover:bg-stone-100 dark:hover:bg-stone-800 ${
                              i.expired ? "text-stone-400" : ""
                            }`}
                          >
                            <span className="block truncate">
                              {itemName(i, lang)}
                            </span>
                            {i.expired ? (
                              <span className="text-red-600 dark:text-red-400">
                                {t.warranty.expiredOn(fmtDate(i.guaranteeEnds, lang))}
                              </span>
                            ) : (
                              <span className="text-stone-500">
                                {t.warranty.kindShort(i.guaranteeType, i.guaranteeYears)}{" "}
                                · {t.warranty.untilLower(fmtDate(i.guaranteeEnds, lang))}
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        ))}
    </>
  );
}
