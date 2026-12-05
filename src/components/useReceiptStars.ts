"use client";

import { useMoney } from "./useMoney";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import {
  setReceiptStar,
  useReceiptAutoStar,
  useReceiptAutoStarThreshold,
  useStarredReceipts,
  useUnstarredReceipts,
} from "@/lib/store";

type Starrable = { id: string; total: number; currency: string };

// Whether a receipt is starred: by hand, or automatically because its total
// reaches the amount set in Settings (and the star was not taken off).
export function useReceiptStars() {
  const starred = useStarredReceipts();
  const unstarred = useUnstarredReceipts();
  const autoOn = useReceiptAutoStar();
  const threshold = useReceiptAutoStarThreshold();
  const { rates } = useMoney();

  const isAuto = (r: Starrable) =>
    autoOn &&
    r.total > 0 &&
    convert(r.total, r.currency, "HUF", rates ?? FALLBACK_RATES) >= threshold;
  const isStarred = (r: Starrable) =>
    starred.includes(r.id) || (isAuto(r) && !unstarred.includes(r.id));
  const toggle = (r: Starrable) => setReceiptStar(r.id, !isStarred(r), isAuto(r));
  return { isStarred, isAuto, toggle };
}
