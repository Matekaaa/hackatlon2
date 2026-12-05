"use client";

import Link from "next/link";
import { useT } from "./useT";

// The card on a list page while there are no receipts yet: "No receipts yet"
// and the scan button, centred. The same on Receipts, Items, Warranties and
// Recalls.
export default function EmptyActions() {
  const { t } = useT();
  return (
    <section data-testid="empty-receipts" className="rounded-[18px] bg-cell p-8 text-center shadow-card">
      <p className="text-lg font-semibold">{t.ledger.empty}</p>
      <div className="mt-4 flex justify-center">
        <Link
          href="/scan"
          className="pressable rounded-full bg-tint px-5 py-2 text-sm font-medium text-white hover:brightness-110 dark:text-black"
        >
          {t.ledger.scan}
        </Link>
      </div>
    </section>
  );
}
