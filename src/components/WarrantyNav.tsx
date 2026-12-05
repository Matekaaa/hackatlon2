"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { allItems, warrantyByCategory } from "@/lib/spending";
import { capCount } from "@/lib/format";
import { useReceipts } from "@/lib/store";
import { categoryText } from "@/lib/i18n";
import { useT } from "./useT";

// "Warranties" in the sidebar: just the categories (Active/Expired are split
// on the category page). Products are searched on the library page instead.
export default function WarrantyNav({
  onNavigate,
}: {
  onNavigate: () => void;
}) {
  const groups = warrantyByCategory(allItems(useReceipts()));
  const { t, lang } = useT();
  const pathname = usePathname();

  // Always first in the section: help when something broke or goes back.
  const help = (
    <Link
      href="/warranties/help"
      onClick={onNavigate}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
        pathname === "/warranties/help"
          ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100"
          : "text-emerald-700 hover:bg-stone-100 dark:text-emerald-400 dark:hover:bg-stone-800"
      }`}
    >
      <span>🛠️</span>
      <span className="flex-1">{t.claim.navHelp}</span>
    </Link>
  );

  if (groups.length === 0) {
    return (
      <div className="flex flex-col gap-1">
        {help}
        <p className="px-3 py-2 text-sm text-stone-500">{t.warranty.navNone}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {help}
      {groups.map(({ category: c, items, active }) => {
        const href = `/warranties/${c.slug}`;
        return (
          <Link
            key={c.slug}
            href={href}
            onClick={onNavigate}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
              pathname === href
                ? "bg-emerald-100 font-medium text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100"
                : "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            }`}
          >
            <span>{c.emoji}</span>
            <span className="flex-1">{categoryText(c, lang).name}</span>
            <span
              title={t.warranty.navCountTitle(active, items.length - active)}
              className="shrink-0 rounded-full bg-stone-100 px-2 text-xs whitespace-nowrap text-stone-600 dark:bg-stone-800 dark:text-stone-300"
            >
              {capCount(items.length)}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
