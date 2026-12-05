"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { allItems, warrantyByCategory } from "@/lib/spending";
import { capCount } from "@/lib/format";
import { useReceipts } from "@/lib/store";
import { categoryText } from "@/lib/i18n";
import { useT } from "./useT";

// "Warranties" in the sidebar: an Active and an Expired group, each listing
// categories. Products are searched on the library page instead.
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
  const pathname = usePathname();

  if (groups.length === 0) {
    return (
      <p className="px-3 py-2 text-sm text-stone-500">{t.warranty.navNone}</p>
    );
  }

  const sections = statuses.map((st) => ({
    ...st,
    rows: groups
      .map((g) => ({
        category: g.category,
        matches: g.items.filter(
          (i) => i.expired === st.expired,
        ),
      }))
      .filter((g) => g.matches.length > 0),
  }));

  return (
    <>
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
                </div>
              );
            })}
          </div>
        ))}
    </>
  );
}
