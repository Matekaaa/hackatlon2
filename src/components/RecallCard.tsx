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
      className="group rounded-2xl border-2 border-red-500 bg-red-50 p-5 text-red-950 transition hover:shadow-md dark:bg-red-950/40 dark:text-red-100"
    >
      <h2 className="text-lg font-bold">🚨 {t.recalls.cardTitle(hits.length)}</h2>
      <p className="mt-1 text-sm">{t.recalls.cardText}</p>
      <ul className="mt-3 flex flex-col gap-1 text-sm">
        {hits.slice(0, 3).map((h) => (
          <li key={`${h.key}|${h.alert.id}`}>
            <span className="font-medium">{itemName(h.item, lang)}</span>
            <span className="text-red-800 dark:text-red-300"> · {h.alert[lang].risk}</span>
          </li>
        ))}
      </ul>
      <span className="mt-3 inline-block text-sm font-medium underline-offset-4 group-hover:underline">
        {t.recalls.details}
      </span>
    </Link>
  );
}
