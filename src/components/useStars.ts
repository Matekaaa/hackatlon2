"use client";

import { useMoney } from "./useMoney";
import { itemKey, toHuf, type Item } from "@/lib/spending";
import {
  setStar,
  useAutoStar,
  useAutoStarThreshold,
  useStarred,
  useUnstarred,
} from "@/lib/store";

// Whether an item is starred: by hand, or automatically because it costs at
// least the amount set in Settings (and the user did not take the star off).
export function useStars() {
  const starred = useStarred();
  const unstarred = useUnstarred();
  const autoOn = useAutoStar();
  const threshold = useAutoStarThreshold();
  const { rates } = useMoney();

  const keyOf = (i: Item) =>
    i.receiptId != null && i.index != null ? itemKey(i.receiptId, i.index) : null;
  const isAuto = (i: Item) => autoOn && i.lineTotal > 0 && toHuf(i, rates) >= threshold;
  const isStarred = (i: Item) => {
    const k = keyOf(i);
    if (k == null) return false;
    return starred.includes(k) || (isAuto(i) && !unstarred.includes(k));
  };
  const toggle = (i: Item) => {
    const k = keyOf(i);
    if (k != null) setStar(k, !isStarred(i), isAuto(i));
  };
  return { isStarred, isAuto, toggle };
}
