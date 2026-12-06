"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Icon from "./Icon";
import { useT } from "./useT";

// The pages visited in this tab, in order. Lives as long as the app does, so a
// reload (or a link opened straight onto a page) starts it again.
const trail: string[] = [];

function note(path: string) {
  if (trail.at(-1) === path) return;
  // Arriving at the page before the last one is going back: drop the last.
  if (trail.at(-2) === path) trail.pop();
  else trail.push(path);
}

// Where Back leads with nothing before it in this tab: the page one level up.
export function parentOf(path: string): string {
  const parts = path.split("/").filter(Boolean);
  if (parts.length <= 1) return "/";
  if (parts[0] === "categories" && parts.length === 2) return "/library";
  return "/" + parts.slice(0, -1).join("/");
}

// One step back, on every page but the home page and the sign-in page.
export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useT();
  useEffect(() => note(pathname), [pathname]);

  if (pathname === "/" || pathname.startsWith("/login")) return null;

  const back = () => {
    if (trail.length > 1 && trail.at(-1) === pathname) router.back();
    else {
      // Up a level, in place of this page: Back again keeps going up
      // instead of returning here.
      trail.pop();
      router.replace(parentOf(pathname));
    }
  };

  return (
    <button
      type="button"
      onClick={back}
      data-testid="back"
      className="pressable -mt-5 mb-3 -ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-[1.0625rem] text-tint md:-mt-10 md:mb-4"
    >
      <Icon name="chevronLeft" size={22} strokeWidth={2.25} />
      {t.nav.back}
    </button>
  );
}
