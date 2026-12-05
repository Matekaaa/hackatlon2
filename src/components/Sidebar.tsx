"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { categoriesIn, groups } from "@/lib/categories";
import { categoryText, groupText } from "@/lib/i18n";
import Icon from "./Icon";
import { useT } from "./useT";
import { useRecalls } from "./useRecalls";

// The global navigation, after apple.com: one thin translucent bar with the
// few places there are. On phones the menu opens as a sheet below the bar,
// with large links and the categories underneath.
export default function Sidebar() {
  const [open, setOpen] = useState(false);
  const { t, lang } = useT();
  const pathname = usePathname();
  const recalls = useRecalls().hits.length;

  const links = [
    { href: "/", label: t.nav.overview, active: pathname === "/" },
    { href: "/library", label: t.nav.libraryShort, active: pathname.startsWith("/library") },
    { href: "/warranties", label: t.nav.warranties, active: pathname.startsWith("/warranties") },
    { href: "/receipts", label: t.nav.receipts, active: pathname.startsWith("/receipts") },
    { href: "/recalls", label: t.nav.recalls, active: pathname.startsWith("/recalls"), dot: recalls > 0 },
  ];
  const sheetLinks = [
    ...links,
    { href: "/settings", label: t.nav.settings, active: pathname === "/settings" },
    { href: "/login", label: t.nav.login, active: pathname === "/login" },
  ];

  // Close on navigation and on Escape; keep the page still behind the sheet.
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40">
      <div className="material-bar relative z-10 border-b border-sep/60 pt-[env(safe-area-inset-top)]">
        <nav aria-label={t.nav.main} className="relative mx-auto flex h-12 max-w-5xl items-center gap-2 px-2 md:px-6">
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={open}
            aria-controls="nav-sheet"
            className="pressable grid h-11 w-11 place-items-center rounded-full text-label md:hidden"
          >
            <MenuGlyph open={open} />
          </button>

          <Link
            href="/"
            className="text-[1.1875rem] font-semibold tracking-[-0.02em] max-md:absolute max-md:left-1/2 max-md:-translate-x-1/2"
          >
            AfterBuy
          </Link>

          <ul className="mx-auto hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={l.active ? "page" : undefined}
                  className={`relative block rounded-full px-3 py-1.5 text-[0.8125rem] transition-colors duration-150 ${
                    l.active ? "text-label" : "text-label-2 hover:text-label"
                  }`}
                >
                  {l.label}
                  {l.dot && <span aria-hidden className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-red-500" />}
                  {l.active && <span aria-hidden className="absolute inset-x-3 -bottom-[7px] h-px bg-label" />}
                </Link>
              </li>
            ))}
          </ul>

          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/settings"
              aria-label={t.nav.settings}
              title={t.nav.settings}
              className="hidden h-9 w-9 place-items-center rounded-full text-label-2 transition-colors hover:text-label md:grid"
            >
              <Icon name="gear" size={18} />
            </Link>
            <Link
              href="/login"
              className="hidden px-2 text-[0.8125rem] text-label-2 transition-colors hover:text-label md:block"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/scan"
              aria-label={t.nav.scan}
              className="pressable flex h-9 items-center gap-1.5 rounded-full bg-tint px-3.5 text-[0.8125rem] font-medium text-white max-md:w-9 max-md:justify-center max-md:px-0 dark:text-black"
            >
              <Icon name="camera" size={17} strokeWidth={2} />
              <span className="max-md:sr-only">{t.nav.scanShort}</span>
            </Link>
          </div>
        </nav>
      </div>

      {/* Phone menu: a sheet that drops from the bar, links settling in one after another. */}
      <div
        id="nav-sheet"
        inert={!open}
        className={`material-bar fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] bottom-0 overflow-y-auto overscroll-contain transition-[opacity,transform] duration-300 ease-[var(--ease-drawer)] motion-reduce:transform-none md:hidden ${
          open ? "opacity-100" : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        <div className="px-8 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
          <ul className="flex flex-col gap-1">
            {sheetLinks.map((l, i) => (
              <li
                key={l.href}
                style={{ transitionDelay: open ? `${40 + i * 25}ms` : "0ms" }}
                className={`transition-[opacity,transform] duration-300 ease-[var(--ease-out)] motion-reduce:transform-none ${
                  open ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0"
                }`}
              >
                <Link
                  href={l.href}
                  aria-current={l.active ? "page" : undefined}
                  className={`flex items-center gap-2 py-1.5 text-[1.75rem] leading-tight font-semibold tracking-[-0.015em] ${
                    l.active ? "text-label" : "text-label/80"
                  }`}
                >
                  {l.label}
                  {"dot" in l && l.dot && <span aria-hidden className="h-2 w-2 rounded-full bg-red-500" />}
                </Link>
              </li>
            ))}
          </ul>

          <p className="mt-10 text-[0.8125rem] text-label-2">{t.nav.categories}</p>
          <div className="mt-3 grid gap-6">
            {groups.map((g) => (
              <div key={g.id}>
                <p className="text-[0.8125rem] font-semibold">{groupText(g, lang).name}</p>
                <ul className="mt-1">
                  {categoriesIn(g.id).map((c) => (
                    <li key={c.slug}>
                      <Link href={`/categories/${c.slug}`} className="block py-1.5 text-[1.0625rem] text-label/80 hover:text-label">
                        {categoryText(c, lang).name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}

// Two lines that fold into a cross, like apple.com's menu button.
function MenuGlyph({ open }: { open: boolean }) {
  const line =
    "absolute left-0 h-[1.5px] w-[18px] rounded-full bg-current transition-transform duration-300 ease-[var(--ease-out)]";
  return (
    <span aria-hidden className="relative block h-[18px] w-[18px]">
      <span className={`${line} top-[5px] ${open ? "translate-y-[3.5px] rotate-45" : ""}`} />
      <span className={`${line} top-[12px] ${open ? "-translate-y-[3.5px] -rotate-45" : ""}`} />
    </span>
  );
}
