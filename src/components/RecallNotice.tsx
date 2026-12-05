"use client";

import Link from "next/link";
import { useItemRecalls } from "./useRecalls";
import { useT } from "./useT";

// A recalled item's page only carries a short warning that opens the Recalls
// page, where the details are. Nothing shows when the item has no recall.
export default function RecallNotice({ itemKey }: { itemKey: string }) {
  const { hits } = useItemRecalls(itemKey);
  const { t } = useT();
  if (hits.length === 0) return null;
  return (
    <Link
      href="/recalls"
      data-testid="item-recall"
      className="flex items-center gap-2 font-medium text-danger hover:underline"
    >
      <span
        aria-hidden
        className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-danger-soft text-xs leading-none font-semibold"
      >
        {t.recalls.markLetter}
      </span>
      {t.recalls.itemWarning}
    </Link>
  );
}
