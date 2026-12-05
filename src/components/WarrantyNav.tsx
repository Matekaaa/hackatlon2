"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { allItems, warrantyByCategory } from "@/lib/spending";
import { useReceipts } from "@/lib/store";
import { categoryText } from "@/lib/i18n";
import { useT } from "./useT";
import { CategoryLink, navRowClass } from "./Sidebar";
import { Tile } from "./Icon";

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
      aria-current={pathname === "/warranties/help" ? "page" : undefined}
      className={navRowClass(pathname === "/warranties/help")}
    >
      <Tile icon="shield" color="#00c7be" />
      <span className="min-w-0 flex-1 truncate">{t.claim.navHelp}</span>
    </Link>
  );

  if (groups.length === 0) {
    return (
      <p className="px-2 py-2 text-footnote text-label-3">{t.warranty.navNone}</p>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      {help}
      {groups.map(({ category: c, items, active }) => (
        <CategoryLink
          key={c.slug}
          slug={c.slug}
          color={c.color}
          href={`/warranties/${c.slug}`}
          name={categoryText(c, lang).name}
          n={items.length}
          title={t.warranty.navCountTitle(active, items.length - active)}
          onClick={onNavigate}
        />
      ))}
    </div>
  );
}
