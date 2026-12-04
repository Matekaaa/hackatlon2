"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { allItems, warrantyByCategory } from "@/lib/spending";
import { useReceipts } from "@/lib/store";

// "Warranties" in the sidebar: an Active and an Expired group, each listing
// categories (expandable to their products), plus a product search.
export default function WarrantyNav({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const groups = warrantyByCategory(allItems(useReceipts()));
  const statuses = [
    { id: "active", title: "Active", expired: false },
    { id: "expired", title: "Expired", expired: true },
  ];
  const [open, setOpen] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const pathname = usePathname();

  if (groups.length === 0) {
    return (
      <p className="px-3 py-2 text-sm text-stone-500">No warranties yet</p>
    );
  }

  const q = query.trim().toLowerCase();
  const matchesQuery = (i: (typeof groups)[number]["items"][number]) =>
    !q ||
    `${i.productName} ${i.rawName} ${i.store ?? ""}`.toLowerCase().includes(q);
  const sections = statuses.map((st) => ({
    ...st,
    rows: groups
      .map((g) => ({
        category: g.category,
        matches: g.items.filter(
          (i) => i.expired === st.expired && matchesQuery(i),
        ),
      }))
      .filter((g) => g.matches.length > 0),
  }));
  const nothingFound = q !== "" && sections.every((x) => x.rows.length === 0);

  const toggle = (slug: string) =>
    setOpen((o) =>
      o.includes(slug) ? o.filter((x) => x !== slug) : [...o, slug],
    );

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search products…"
        aria-label="Search products under warranty"
        className="mx-1 mb-1 rounded-lg border border-stone-200 bg-transparent px-3 py-1.5 text-sm outline-none placeholder:text-stone-400 focus:border-emerald-500 dark:border-stone-700"
      />
      {nothingFound && (
        <p className="px-3 py-2 text-sm text-stone-500">No matching products</p>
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
              const expanded = q !== "" || open.includes(key);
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
                    <button
                      onClick={() => toggle(key)}
                      aria-expanded={expanded}
                      aria-label={`${expanded ? "Collapse" : "Expand"} ${c.name}`}
                      className="py-2 pr-1 pl-3 text-xs text-stone-500"
                    >
                      <span
                        className={`inline-block transition-transform ${expanded ? "" : "-rotate-90"}`}
                      >
                        ▾
                      </span>
                    </button>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      className="flex flex-1 items-center gap-2 py-2 pr-3"
                    >
                      <span>{c.emoji}</span>
                      <span className="flex-1">{c.name}</span>
                      <span
                        title={`${matches.length} ${st.expired ? "expired" : "under guarantee"}`}
                        className="rounded-full bg-stone-100 px-2 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                      >
                        {matches.length}
                      </span>
                    </Link>
                  </div>
                  {expanded && (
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
                              {i.productName}
                            </span>
                            {i.expired ? (
                              <span className="text-red-600 dark:text-red-400">
                                Expired {i.guaranteeEnds}
                              </span>
                            ) : (
                              <span className="text-stone-500">
                                Until {i.guaranteeEnds}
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
