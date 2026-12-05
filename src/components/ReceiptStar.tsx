"use client";

import { useT } from "./useT";
import Icon from "./Icon";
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
      className={`pressable grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${
        on ? "text-label" : "text-label-3 hover:text-label"
      } ${className}`}
    >
      <Icon name="star" size={18} filled={on} />
    </button>
  );
}
