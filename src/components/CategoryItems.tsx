"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ft } from "@/lib/format";
import { getLastReceiptRaw, subscribeLastReceipt } from "@/lib/lastReceipt";
import type { ParsedReceipt } from "@/lib/receipt";

export default function CategoryItems({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) {
  const raw = useSyncExternalStore(
    subscribeLastReceipt,
    getLastReceiptRaw,
    () => null,
  );
  const receipt = raw ? (JSON.parse(raw) as ParsedReceipt) : null;
  const items = receipt?.lines.filter((l) => l.category === slug) ?? [];

  if (!receipt || items.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-stone-700 dark:bg-stone-900">
        <p className="text-stone-600 dark:text-stone-400">
          No items in {name} yet.
        </p>
        <Link
          href="/scan"
          className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Scan a receipt
        </Link>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <h2 className="font-semibold">
        From your last receipt ({receipt.store}, {receipt.date})
      </h2>
      <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
        {items.map((l, i) => (
          <li key={i} className="flex justify-between gap-4 py-2 text-sm">
            <div>
              <div className="font-medium">{l.productName}</div>
              {l.guaranteeEnds && (
                <div className="text-xs text-stone-500">
                  Legal guarantee until {l.guaranteeEnds}
                </div>
              )}
            </div>
            <div className="shrink-0">{ft(l.lineTotal)}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
