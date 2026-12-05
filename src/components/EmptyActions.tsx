"use client";

import Link from "next/link";
import { useT } from "./useT";

// The next step under an empty list (no receipts yet): scan one, or try the
// sample receipt. The same pair as on the empty Receipts page.
export default function EmptyActions() {
  const { t } = useT();
  return (
    <div className="mt-4 flex flex-wrap items-center gap-4">
      <Link
        href="/scan"
        className="pressable inline-flex min-h-11 items-center rounded-full bg-tint px-5 text-sm font-medium text-white hover:brightness-110 dark:text-black"
      >
        {t.ledger.scan}
      </Link>
      <Link href="/scan?sample=1" className="inline-flex min-h-11 items-center text-sm font-medium text-tint underline">
        {t.ledger.trySample}
      </Link>
    </div>
  );
}
