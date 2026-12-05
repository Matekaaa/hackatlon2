"use client";

import Link from "next/link";
import { itemName } from "@/lib/i18n";
import { useRecalls } from "./useRecalls";
import { useT } from "./useT";

// Home page card for products of the user that were recalled, laid out like
// the price drop card: one row per product with the alert's risk level where
// that card shows the saving (on phones it is a tag in the bottom row, where
// the price drop card has its tags), and a way to hide a row.
export default function RecallCard() {
  const { hits, hidden, dismiss, showHidden } = useRecalls();
  const { t, lang } = useT();
  if (!hits.length && !hidden) return null;
  const restore = hidden > 0 && (
    <button
      type="button"
      data-testid="show-hidden-recalls"
      onClick={showHidden}
      className="text-xs font-medium underline-offset-4 hover:underline"
    >
      {t.priceDrops.showHidden(hidden)}
    </button>
  );
  // Everything is hidden: no card, only the way back.
  if (!hits.length) return <p className="text-label-2">{restore}</p>;
  return (
    <section data-testid="recall-card" className="rounded-[18px] bg-cell p-6 shadow-card">
      <h2 className="text-headline text-danger">{t.recalls.cardTitle(hits.length)}</h2>
      <p className="mt-1 text-subhead text-label-2">{t.recalls.cardText}</p>
      <ul className="mt-3 flex flex-col gap-3">
        {hits.slice(0, 5).map((h) => {
          const level = h.alert[lang].level;
          return (
            <li key={`${h.key}|${h.alert.id}`} data-testid="recall-row" className="rounded-[14px] bg-ground p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">{itemName(h.item, lang)}</span>
                <span className="hidden font-semibold text-danger sm:inline">{level}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <span className="rounded-full bg-danger-soft px-2 py-0.5 font-medium text-danger sm:hidden">
                  {level}
                </span>
                <Link href="/recalls" className="font-medium underline-offset-4 hover:underline">
                  {t.recalls.details}
                </Link>
                <button
                  type="button"
                  data-testid="recall-hide"
                  onClick={() => dismiss(h)}
                  className="text-label-2 underline-offset-4 hover:underline"
                >
                  {t.priceDrops.dismiss}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {restore && <p className="mt-3">{restore}</p>}
    </section>
  );
}
