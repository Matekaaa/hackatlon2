"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { categoriesIn, groups } from "@/lib/categories";
import { categoryText, groupText } from "@/lib/i18n";
import Icon, { type IconName } from "./Icon";
import { useT } from "./useT";
import { useRecalls } from "./useRecalls";
import { useSession } from "@/lib/session";
import { signOut } from "@/lib/signOut";
import { useHydrated, useReceipts } from "@/lib/store";

// The global navigation, after apple.com: one thin translucent bar with the
// few places there are. On phones the menu opens as a sheet below the bar,
// with large links and the categories underneath.
export default function Sidebar() {
  const [open, setOpen] = useState(false);
  const session = useSession();
  // Signed in to an account (not the single local user of a server without accounts).
  const account =
    session.status === "ready" && session.user && session.user.id !== "local" ? session.user : null;
  const { t, lang } = useT();
  const who = account ? (account.isDemo ? t.account.demoUser : (account.email ?? "")) : "";
  const pathname = usePathname();
  const recalls = useRecalls().hits.length;
  // With no receipts the group headings below have nowhere useful to go
  // (their search page is just the empty card): they stay plain text.
  const hydrated = useHydrated();
  const receiptCount = useReceipts().length;
  const noReceipts = hydrated && receiptCount === 0;
  // Nobody signed in (e.g. reading /privacy before signing in): every app
  // link would only bounce to /login, so the bar shows just the name.
  const signedOut =
    (session.status === "ready" && !session.user) || (pathname === "/privacy" && session.status === "loading");

  const links = [
    { href: "/", label: t.nav.overview, active: pathname === "/" },
    { href: "/library", label: t.nav.libraryShort, active: pathname.startsWith("/library") },
    { href: "/warranties", label: t.nav.warranties, active: pathname.startsWith("/warranties") },
    { href: "/receipts", label: t.nav.receipts, active: pathname.startsWith("/receipts") },
    { href: "/recalls", label: t.nav.recalls, active: pathname.startsWith("/recalls"), dot: recalls > 0 },
  ];
  const bottomLinks = [
    { href: "/settings", label: t.nav.settings, active: pathname === "/settings" },
    ...(account ? [] : [{ href: "/login", label: t.nav.login, active: pathname === "/login" }]),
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

  // The sign-in page stands alone: nothing in the menu works before signing in.
  if (pathname.startsWith("/login")) return null;

  return (
    <header className="sticky top-0 z-40">
      <div className="material-bar relative z-10 border-b border-sep/60 pt-[env(safe-area-inset-top)]">
        <nav aria-label={t.nav.main} className="relative mx-auto flex h-12 max-w-5xl items-center gap-2 px-2 md:px-6">
          {signedOut ? (
            <span aria-hidden className="h-11 w-11 md:hidden" />
          ) : (
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={open}
            aria-controls="nav-sheet"
            className="pressable grid h-11 w-11 place-items-center rounded-full text-label md:hidden"
          >
            <MenuGlyph open={open} />
          </button>
          )}

          <Link
            href={signedOut ? "/login" : "/"}
            translate="no"
            className="text-[1.1875rem] font-semibold tracking-[-0.02em] max-md:absolute max-md:left-1/2 max-md:-translate-x-1/2"
          >
            AfterBuy
          </Link>

          {!signedOut && (
          <>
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
            {account ? (
              <span className="hidden items-center gap-1 md:flex">
                <span title={who} className="max-w-40 truncate px-1 text-[0.8125rem] text-label-2">
                  {who}
                </span>
                <button
                  onClick={() => signOut()}
                  className="rounded-full px-2 py-1 text-[0.8125rem] text-label-2 transition-colors hover:text-label"
                >
                  {t.account.signOut}
                </button>
              </span>
            ) : (
              <Link
                href="/login"
                className="hidden px-2 text-[0.8125rem] text-label-2 transition-colors hover:text-label md:block"
              >
                {t.nav.login}
              </Link>
            )}
            {/* On phones Scan lives in the tab bar at the bottom (in thumb reach). */}
            <Link
              href="/scan"
              aria-label={t.nav.scan}
              className="pressable hidden h-9 items-center gap-1.5 rounded-full bg-tint px-3.5 text-[0.8125rem] font-medium text-white md:flex dark:text-black"
            >
              <Icon name="camera" size={17} strokeWidth={2} />
              <span>{t.nav.scanShort}</span>
            </Link>
          </div>
          </>
          )}
        </nav>
      </div>

      {/* Phone menu: a sheet that drops from the bar, links settling in one after another. */}
      {!signedOut && (
      <div
        id="nav-sheet"
        inert={!open}
        className={`material-bar fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] bottom-0 overflow-y-auto overscroll-contain transition-[opacity,transform] duration-300 ease-[var(--ease-drawer)] motion-reduce:transform-none md:hidden ${
          open ? "opacity-100" : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        <div className="px-8 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))]">
          <ul className="flex flex-col gap-1">
            {links.map((l, i) => (
              <SheetItem key={l.href} open={open} index={i} href={l.href} active={l.active} dot={l.dot}>
                {l.label}
              </SheetItem>
            ))}
          </ul>

          {groups.map((g, gi) => (
            <section key={g.id} className="mt-8">
              <ul className="flex flex-col">
                <SheetItem
                  open={open}
                  index={links.length + gi * 4}
                  href={`/library?f=${g.id}`}
                  active={false}
                  plain={noReceipts}
                >
                  {groupText(g, lang).name}
                </SheetItem>
              </ul>
              <ul className="mt-1 flex flex-col">
                {categoriesIn(g.id).map((c, ci) => (
                  <SheetItem
                    key={c.slug}
                    open={open}
                    index={links.length + gi * 4 + ci}
                    href={`/categories/${c.slug}`}
                    active={pathname.startsWith(`/categories/${c.slug}`)}
                    small
                  >
                    {categoryText(c, lang).name}
                  </SheetItem>
                ))}
              </ul>
            </section>
          ))}

          {/* Account and preferences last: used less often than the rest. */}
          <ul className="mt-10 flex flex-col gap-1 border-t border-sep/70 pt-6">
            {bottomLinks.map((l, i) => (
              <SheetItem key={l.href} open={open} index={links.length + 12 + i} href={l.href} active={l.active}>
                {l.label}
              </SheetItem>
            ))}
          </ul>
          {account && (
            <div className="mt-2">
              <p className="truncate text-footnote text-label-2">{t.account.signedInAs(who)}</p>
              <button
                onClick={() => signOut()}
                className="mt-1 py-1.5 text-[1.75rem] leading-tight font-semibold tracking-[-0.015em] text-label/80 hover:text-label"
              >
                {t.account.signOut}
              </button>
            </div>
          )}
        </div>
      </div>
      )}

      {!signedOut && !pathname.startsWith("/scan") && <TabBar pathname={pathname} />}
    </header>
  );
}

// Phones only: the main places with Scan in the middle, at the bottom where a
// thumb reaches; Recalls, the categories and Settings stay in the menu.
// Hidden on /scan, whose own Add/Reject bar sits there.
function TabBar({ pathname }: { pathname: string }) {
  const { t } = useT();
  const tabs: { href: string; label: string; icon: IconName; active: boolean; primary?: boolean }[] = [
    { href: "/", label: t.nav.overview, icon: "home", active: pathname === "/" },
    { href: "/library", label: t.nav.libraryShort, icon: "search", active: pathname.startsWith("/library") || pathname.startsWith("/categories") },
    { href: "/scan", label: t.nav.scanShort, icon: "camera", active: false, primary: true },
    { href: "/warranties", label: t.nav.warranties, icon: "shield", active: pathname.startsWith("/warranties") },
    { href: "/receipts", label: t.nav.receipts, icon: "receipt", active: pathname.startsWith("/receipts") },
  ];
  return (
    <nav
      id="tab-bar"
      aria-label={t.nav.tabs}
      className="material-bar fixed inset-x-0 bottom-0 z-30 border-t border-sep/60 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={`pressable flex min-h-[4.375rem] flex-col items-center justify-center gap-1 text-[0.8125rem] leading-tight font-medium ${
                tab.primary ? "text-tint" : tab.active ? "text-label" : "text-label-2"
              }`}
            >
              {tab.primary ? (
                <span aria-hidden className="grid h-11 w-[3.75rem] place-items-center rounded-full bg-tint text-white dark:text-black">
                  <Icon name={tab.icon} size={25} strokeWidth={2} />
                </span>
              ) : (
                <Icon name={tab.icon} size={27} strokeWidth={tab.active ? 2.1 : 1.75} />
              )}
              <span>{tab.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// One large link in the phone menu; each settles in a moment after the one above.
function SheetItem({
  open,
  index,
  href,
  active,
  dot,
  small = false,
  plain = false,
  children,
}: {
  open: boolean;
  index: number;
  href: string;
  active: boolean;
  dot?: boolean;
  // Categories under a group: 30% smaller than the main links.
  small?: boolean;
  // Not a link: a heading only.
  plain?: boolean;
  children: React.ReactNode;
}) {
  const cls = `flex items-center gap-2 font-semibold tracking-[-0.015em] ${
    small ? "py-1 text-[1.225rem] leading-snug" : "py-1.5 text-[1.75rem] leading-tight"
  }`;
  return (
    <li
      style={{ transitionDelay: open ? `${40 + Math.min(index, 16) * 20}ms` : "0ms" }}
      className={`transition-[opacity,transform] duration-300 ease-[var(--ease-out)] motion-reduce:transform-none ${
        open ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0"
      }`}
    >
      {plain ? (
        <span data-testid="sheet-heading" className={`${cls} text-label-2`}>
          {children}
        </span>
      ) : (
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={`${cls} ${active ? "text-label" : "text-label/80 hover:text-label"}`}
        >
          {children}
          {dot && <span aria-hidden className="h-2 w-2 rounded-full bg-red-500" />}
        </Link>
      )}
    </li>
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
