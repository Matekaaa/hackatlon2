"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { categoriesIn, groups } from "@/lib/categories";
import { allItems } from "@/lib/spending";
import {
  toggleSection,
  useCollapsedSections,
  useReceipts,
} from "@/lib/store";
import WarrantyNav from "./WarrantyNav";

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
  const counts = Object.groupBy(allItems(useReceipts()), (i) => i.category);

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3 md:hidden dark:border-stone-800 dark:bg-stone-900">
        <Link href="/" className="font-semibold">
          🧾 Receipt Saver
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-lg px-2 py-1 text-xl hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          ☰
        </button>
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
        <div className="flex items-center justify-between px-4 py-4">
          <Link href="/" onClick={close} className="text-lg font-semibold">
            🧾 Receipt Saver
          </Link>
          <button
            onClick={close}
            aria-label="Close menu"
            className="rounded-lg px-2 text-xl md:hidden"
          >
            ✕
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
          <NavLink href="/" onClick={close}>
            🏠 Home
          </NavLink>
          <NavLink href="/scan" onClick={close}>
            📷 Scan a receipt
          </NavLink>
          <NavLink href="/library" onClick={close}>
            🔍 Search library
          </NavLink>
          <NavLink href="/big-purchases" onClick={close} highlight>
            💎 Big purchases
          </NavLink>
          <NavLink href="/library?f=starred" onClick={close}>
            ⭐ Starred
          </NavLink>

          {groups.map((g) => (
            <Section key={g.id} id={g.id} title={g.name}>
              {categoriesIn(g.id).map((c) => (
                <NavLink
                  key={c.slug}
                  href={`/categories/${c.slug}`}
                  onClick={close}
                >
                  <span>{c.emoji}</span>
                  <span className="flex-1">{c.name}</span>
                  <span
                    title={`${counts[c.slug]?.length ?? 0} items`}
                    className={`rounded-full px-2 text-xs ${
                      counts[c.slug]
                        ? "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                        : "text-stone-400 dark:text-stone-600"
                    }`}
                  >
                    {counts[c.slug]?.length ?? 0}
                  </span>
                </NavLink>
              ))}
            </Section>
          ))}

          <Section id="warranties" title="Warranties">
            <WarrantyNav onNavigate={close} />
          </Section>
        </nav>

        <div className="flex flex-col gap-1 border-t border-stone-200 px-3 py-3 dark:border-stone-800">
          <NavLink href="/settings" onClick={close}>
            ⚙️ Settings
          </NavLink>
          <NavLink href="/login" onClick={close}>
            👤 Log in
          </NavLink>
        </div>
      </aside>
    </>
  );
}
