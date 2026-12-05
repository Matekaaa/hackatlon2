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
import Icon, { CategoryTile, Tile, type IconName } from "./Icon";
import { useStars } from "./useStars";
import { useReceiptStars } from "./useReceiptStars";
import { useT } from "./useT";
import { useRecalls } from "./useRecalls";
import { categoryText, groupText } from "@/lib/i18n";

// Settings-style navigation row: a coloured tile, the label, a quiet count.
export function navRowClass(active: boolean) {
  return `pressable flex min-h-11 items-center gap-3 rounded-[10px] px-2 py-1.5 text-[15px] tracking-[-0.015em] ${
    active ? "bg-tint text-white dark:text-black" : "text-label hover:bg-fill"
  }`;
}

export function NavCount({
  n,
  title,
  tone = "plain",
  active,
}: {
  n: number;
  title?: string;
  tone?: "plain" | "alert" | "star";
  active?: boolean;
}) {
  if (tone !== "plain" && n === 0) return null;
  if (tone === "plain")
    return (
      <span
        title={title}
        className={`shrink-0 text-[15px] whitespace-nowrap tabular-nums ${
          active ? "text-white/80 dark:text-black/70" : n ? "text-label-2" : "text-label-3"
        }`}
      >
        {capCount(n)}
      </span>
    );
  return (
    <span
      title={title}
      className={`grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-xs font-semibold whitespace-nowrap text-white tabular-nums ${
        tone === "alert" ? "bg-red-500" : "bg-amber-500"
      }`}
    >
      {capCount(n)}
    </span>
  );
}

function NavLink({
  href,
  icon,
  color,
  children,
  onClick,
  count,
}: {
  href: string;
  icon: IconName;
  color: string;
  children: React.ReactNode;
  onClick?: () => void;
  count?: React.ReactNode;
}) {
  const active = usePathname() === href;
  return (
    <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined} className={navRowClass(active)}>
      <Tile icon={icon} color={color} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count}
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
    <div className="mt-5 flex flex-col gap-0.5">
      <button
        onClick={() => toggleSection(id)}
        aria-expanded={!collapsed}
        className="flex items-center justify-between rounded-md px-2 py-1 text-footnote font-semibold text-label-2 hover:text-label"
      >
        <span>{title}</span>
        <Icon
          name="chevronDown"
          size={16}
          strokeWidth={2.25}
          className={`text-label-3 transition-transform duration-200 ${collapsed ? "-rotate-90" : ""}`}
        />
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
      {/* Mobile bar: menu on the left, where the menu slides in from. */}
      <div className="material-bar sticky top-0 z-30 grid grid-cols-[44px_1fr_44px] items-center border-b border-sep px-2 pt-[env(safe-area-inset-top)] md:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label={t.nav.openMenu}
          aria-expanded={open}
          className="pressable grid h-11 w-11 place-items-center rounded-full text-tint"
        >
          <Icon name="menu" size={22} strokeWidth={2} />
        </button>
        <Link href="/" className="justify-self-center text-headline">
          AfterBuy
        </Link>
      </div>

      <div
        aria-hidden
        onClick={close}
        className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-300 md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[17.5rem] flex-col border-r border-sep bg-ground transition-transform duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          open ? "translate-x-0 shadow-2xl md:shadow-none" : "-translate-x-full"
        }`}
      >
        {/* On mobile the close button sits where the menu button was. */}
        <div className="flex items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:px-4 md:pt-5">
          <button
            onClick={close}
            aria-label={t.nav.closeMenu}
            className="pressable grid h-11 w-11 place-items-center rounded-full text-tint md:hidden"
          >
            <Icon name="close" size={22} strokeWidth={2} />
          </button>
          <Link href="/" onClick={close} className="flex items-center gap-2.5 text-title-2">
            <Tile icon="receipt" color="var(--tint)" size={30} className="hidden md:grid" />
            AfterBuy
          </Link>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain px-3 pb-4">
          <NavLink href="/" icon="home" color="#34c759" onClick={close}>
            {t.nav.home}
          </NavLink>
          <NavLink href="/scan" icon="camera" color="#007aff" onClick={close}>
            {t.nav.scan}
          </NavLink>
          <NavLink href="/library" icon="search" color="#5856d6" onClick={close}>
            {t.nav.library}
          </NavLink>
          <NavLink
            href="/library?f=starred"
            icon="star"
            color="#ff9500"
            onClick={close}
            count={
              <NavCount
                n={starredCount}
                tone="star"
                title={`${t.items(starredItems)} · ${t.library.receiptsCount(starredReceipts)}`}
              />
            }
          >
            {t.nav.starred}
          </NavLink>
          <NavLink
            href="/recalls"
            icon="alert"
            color="#ff3b30"
            onClick={close}
            count={<NavCount n={recallCount} tone="alert" />}
          >
            {t.nav.recalls}
          </NavLink>

          <Section id="warranties" title={t.nav.warranties}>
            <WarrantyNav onNavigate={close} />
          </Section>

          {groups.map((g) => (
            <Section key={g.id} id={g.id} title={groupText(g, lang).name}>
              {categoriesIn(g.id).map((c) => (
                <CategoryLink
                  key={c.slug}
                  slug={c.slug}
                  color={c.color}
                  name={categoryText(c, lang).name}
                  n={counts[c.slug]?.length ?? 0}
                  title={t.items(counts[c.slug]?.length ?? 0)}
                  onClick={close}
                />
              ))}
            </Section>
          ))}

          <Section id="receipts" title={t.nav.receipts}>
            <NavLink
              href="/receipts"
              icon="receipt"
              color="#8e8e93"
              onClick={close}
              count={<NavCount n={receiptCount} title={t.ledger.count(receiptCount)} />}
            >
              {t.nav.allReceipts}
            </NavLink>
          </Section>
        </nav>

        <div className="flex flex-col gap-0.5 border-t border-sep px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <NavLink href="/settings" icon="gear" color="#8e8e93" onClick={close}>
            {t.nav.settings}
          </NavLink>
          <NavLink href="/login" icon="person" color="#007aff" onClick={close}>
            {t.nav.login}
          </NavLink>
        </div>
      </aside>
    </>
  );
}

export function CategoryLink({
  slug,
  color,
  name,
  n,
  title,
  href = `/categories/${slug}`,
  onClick,
}: {
  slug: string;
  color: string;
  name: string;
  n: number;
  title: string;
  href?: string;
  onClick?: () => void;
}) {
  const active = usePathname() === href;
  return (
    <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined} className={navRowClass(active)}>
      <CategoryTile slug={slug} color={color} />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <NavCount n={n} title={title} active={active} />
    </Link>
  );
}
