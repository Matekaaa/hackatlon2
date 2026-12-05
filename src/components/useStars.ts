"use client";

import { useMoney } from "./useMoney";
import { itemKey, toHuf, todayIso, type Item } from "@/lib/spending";
import {
  setStar,
  useAutoStar,
  useAutoStarExpiring,
  useAutoStarThreshold,
  useStarred,
  useUnstarred,
} from "@/lib/store";
import { warrantyStage } from "@/lib/warranty";

// Whether an item is starred: by hand, or automatically because it costs at
// least the amount set in Settings, or (if turned on) because its guarantee
// runs out soon. Taking the star off an auto-starred item keeps it off.
export function useStars() {
  const starred = useStarred();
  const unstarred = useUnstarred();
  const autoOn = useAutoStar();
  const soonOn = useAutoStarExpiring();
  const threshold = useAutoStarThreshold();
  const { rates } = useMoney();
  const today = soonOn ? todayIso() : "";

  const keyOf = (i: Item) =>
    i.receiptId != null && i.index != null ? itemKey(i.receiptId, i.index) : null;
  // Why an item is starred automatically, if it is.
  const autoReason = (i: Item): "price" | "soon" | null =>
    autoOn && i.lineTotal > 0 && toHuf(i, rates) >= threshold
      ? "price"
      : soonOn && warrantyStage(i.date, i.guaranteeEnds, today) === "soon"
        ? "soon"
        : null;
  const isAuto = (i: Item) => autoReason(i) != null;
  const isStarred = (i: Item) => {
    const k = keyOf(i);
    if (k == null) return false;
    return starred.includes(k) || (isAuto(i) && !unstarred.includes(k));
  };
  const toggle = (i: Item) => {
    const k = keyOf(i);
    if (k != null) setStar(k, !isStarred(i), isAuto(i));
  };
  return { isStarred, isAuto, autoReason, toggle };
}
