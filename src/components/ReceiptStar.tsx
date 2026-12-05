"use client";

import { useT } from "./useT";
import { useReceiptStars } from "./useReceiptStars";

// The star next to a receipt: click to star or unstar the receipt itself.
export default function ReceiptStar({
  receipt,
  className = "",
}: {
  receipt: { id: string; total: number; currency: string };
  className?: string;
}) {
  const { isStarred, toggle } = useReceiptStars();
  const { t } = useT();
  const on = isStarred(receipt);
  return (
    <button
      onClick={() => toggle(receipt)}
      aria-pressed={on}
      aria-label={on ? t.receipt.unstar : t.receipt.star}
      title={on ? t.receipt.unstar : t.receipt.star}
      className={`shrink-0 text-lg leading-5 ${
        on ? "text-amber-500" : "text-stone-300 hover:text-amber-500 dark:text-stone-600"
      } ${className}`}
    >
      {on ? "★" : "☆"}
    </button>
  );
}
