"use client";

import Link from "next/link";
import { itemName } from "@/lib/i18n";
import { useRecalls } from "./useRecalls";
import { useT } from "./useT";

// Home page card for products of the user that were recalled, laid out like
// the price drop card: one row per product with the alert's risk level where
// that card shows the saving.
export default function RecallCard() {
  const { hits } = useRecalls();
  const { t, lang } = useT();
  if (!hits.length) return null;
  return (
    <section data-testid="recall-card" className="rounded-[18px] bg-cell p-6 shadow-card">
      <h2 className="text-headline text-danger">{t.recalls.cardTitle(hits.length)}</h2>
      <p className="mt-1 text-subhead text-label-2">{t.recalls.cardText}</p>
      <ul className="mt-3 flex flex-col gap-3">
        {hits.slice(0, 5).map((h) => (
          <li key={`${h.key}|${h.alert.id}`} data-testid="recall-row" className="rounded-[14px] bg-ground p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{itemName(h.item, lang)}</span>
              <span className="font-semibold text-danger">{h.alert[lang].level}</span>
            </div>
            <div className="mt-2 text-xs">
              <Link href="/recalls" className="font-medium underline-offset-4 hover:underline">
                {t.recalls.details}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
