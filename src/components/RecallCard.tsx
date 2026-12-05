"use client";

import Link from "next/link";
import { itemName } from "@/lib/i18n";
import { useRecalls } from "./useRecalls";
import { useT } from "./useT";

// Red warning on the home page when a product of the user was recalled.
export default function RecallCard() {
  const { hits } = useRecalls();
  const { t, lang } = useT();
  if (!hits.length) return null;
  return (
    <Link
      href="/recalls"
      data-testid="recall-card"
      className="pressable group block rounded-[18px] bg-cell p-6 shadow-card"
    >
      <h2 className="flex items-center gap-2 text-headline text-danger"><span aria-hidden className="h-2 w-2 rounded-full bg-red-500" />{t.recalls.cardTitle(hits.length)}</h2>
      <p className="mt-1 text-subhead text-label-2">{t.recalls.cardText}</p>
      <ul className="mt-3 flex flex-col gap-1 text-subhead">
        {hits.slice(0, 3).map((h) => (
          <li key={`${h.key}|${h.alert.id}`}>
            <span className="font-medium">{itemName(h.item, lang)}</span>
            <span className="text-label-2"> · {h.alert[lang].risk}</span>
          </li>
        ))}
      </ul>
      <span className="mt-4 inline-block text-subhead text-tint group-hover:underline">
        {t.recalls.details}
      </span>
    </Link>
  );
}
