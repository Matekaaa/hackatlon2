"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { categoriesIn, groups } from "@/lib/categories";
import { capCount } from "@/lib/format";
import { allItems } from "@/lib/spending";
import {
  toggleSection,
  useCollapsedSections,
  useReceipts,
} from "@/lib/store";
import WarrantyNav from "./WarrantyNav";
import { useStars } from "./useStars";
import { useReceiptStars } from "./useReceiptStars";
import { useT } from "./useT";
import { useRecalls } from "./useRecalls";
import { categoryText, groupText } from "@/lib/i18n";

function NavLink({
  href,
  children,
  onClick,
  highlight,
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
  highlight?: boolean;
}) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
        active
          ? "bg-emerald-100 font-medium text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100"
          : highlight
            ? "font-medium text-emerald-700 hover:bg-stone-100 dark:text-emerald-400 dark:hover:bg-stone-800"
            : "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
      }`}
    >
      {children}
    </Link>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  const collapsed = useCollapsedSections().includes(id);
  return (
    <div className="mt-4 flex flex-col gap-1">
      <button
        onClick={() => toggleSection(id)}
        aria-expanded={!collapsed}
        className="flex items-center justify-between rounded-lg px-3 py-1 text-xs font-semibold tracking-wide text-stone-500 uppercase hover:bg-stone-100 dark:hover:bg-stone-800"
      >
        <span>{title}</span>
        <span
          aria-hidden
          className={`transition-transform ${collapsed ? "-rotate-90" : ""}`}
        >
          ▾
        </span>
      </button>
      {!collapsed && children}
    </div>
  );
}

export default function Sidebar() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { t, lang } = useT();
  const receipts = useReceipts();
  const receiptCount = receipts.length;
  const items = allItems(receipts);
  const counts = Object.groupBy(items, (i) => i.category);
  const { isStarred } = useStars();
  const receiptStars = useReceiptStars();
  const starredItems = items.filter(isStarred).length;
  const starredReceipts = receipts.filter(receiptStars.isStarred).length;
  const starredCount = starredItems + starredReceipts;
  const recallCount = useRecalls().hits.length;

  return (
    <>
      {/* Mobile top bar */}
      {/* Menu button on the left, where the menu slides in from; app name on the right. */}
      <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-stone-200 bg-white px-4 py-3 md:hidden dark:border-stone-800 dark:bg-stone-900">
        <button
          onClick={() => setOpen(true)}
          aria-label={t.nav.openMenu}
          className="rounded-lg px-2 py-1 text-xl hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          ☰
        </button>
        <Link href="/" className="ml-auto font-semibold">
          🧾 AfterBuy
        </Link>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={close}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-stone-200 bg-white transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 dark:border-stone-800 dark:bg-stone-900 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* On mobile the close button sits where the menu button was. */}
        <div className="flex items-center gap-2 px-4 py-4">
          <button
            onClick={close}
            aria-label={t.nav.closeMenu}
            className="rounded-lg px-2 py-1 text-xl hover:bg-stone-100 md:hidden dark:hover:bg-stone-800"
          >
            ✕
          </button>
          <Link href="/" onClick={close} className="text-lg font-semibold">
            🧾 AfterBuy
          </Link>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
          <NavLink href="/" onClick={close}>
            🏠 {t.nav.home}
          </NavLink>
          <NavLink href="/scan" onClick={close}>
            📷 {t.nav.scan}
          </NavLink>
          <NavLink href="/library" onClick={close}>
            🔍 {t.nav.library}
          </NavLink>
          <NavLink href="/library?f=starred" onClick={close} highlight>
            <span>⭐</span>
            <span className="flex-1">{t.nav.starred}</span>
            {starredCount > 0 && (
              <span
                title={`${t.items(starredItems)} · ${t.library.receiptsCount(starredReceipts)}`}
                className="shrink-0 rounded-full bg-amber-100 px-2 text-xs whitespace-nowrap text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
              >
                {capCount(starredCount)}
              </span>
            )}
          </NavLink>

          <NavLink href="/recalls" onClick={close}>
            <span>🚨</span>
            <span className="flex-1">{t.nav.recalls}</span>
            {recallCount > 0 && (
              <span className="shrink-0 rounded-full bg-red-600 px-2 text-xs whitespace-nowrap text-white">
                {capCount(recallCount)}
              </span>
            )}
          </NavLink>

          <Section id="warranties" title={t.nav.warranties}>
            <WarrantyNav onNavigate={close} />
          </Section>

          {groups.map((g) => (
            <Section key={g.id} id={g.id} title={groupText(g, lang).name}>
              {categoriesIn(g.id).map((c) => (
                <NavLink
                  key={c.slug}
                  href={`/categories/${c.slug}`}
                  onClick={close}
                >
                  <span>{c.emoji}</span>
                  <span className="flex-1">{categoryText(c, lang).name}</span>
                  <span
                    title={t.items(counts[c.slug]?.length ?? 0)}
                    className={`shrink-0 rounded-full px-2 text-xs whitespace-nowrap ${
                      counts[c.slug]
                        ? "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                        : "text-stone-400 dark:text-stone-600"
                    }`}
                  >
                    {capCount(counts[c.slug]?.length ?? 0)}
                  </span>
                </NavLink>
              ))}
            </Section>
          ))}

          <Section id="receipts" title={t.nav.receipts}>
            <NavLink href="/receipts" onClick={close}>
              <span>🧾</span>
              <span className="flex-1">{t.nav.allReceipts}</span>
              <span
                title={t.ledger.count(receiptCount)}
                className={`shrink-0 rounded-full px-2 text-xs whitespace-nowrap ${
                  receiptCount
                    ? "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                    : "text-stone-400 dark:text-stone-600"
                }`}
              >
                {capCount(receiptCount)}
              </span>
            </NavLink>
          </Section>
        </nav>

        <div className="flex flex-col gap-1 border-t border-stone-200 px-3 py-3 dark:border-stone-800">
          <NavLink href="/settings" onClick={close}>
            ⚙️ {t.nav.settings}
          </NavLink>
          <NavLink href="/login" onClick={close}>
            👤 {t.nav.login}
          </NavLink>
        </div>
      </aside>
    </>
  );
}
