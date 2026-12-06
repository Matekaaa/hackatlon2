"use client";

import { useMoney } from "./useMoney";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import { todayIso } from "@/lib/spending";
import { yearly } from "@/lib/savings/report";
import { useReceipts } from "@/lib/store";

// "Overpaid" across every checked receipt and the yearly figure (F5), shared
// by Overview and the Receipts page so the two never disagree.
export function useOverpaid() {
  const receipts = useReceipts();
  const { rates } = useMoney();
  const r = rates ?? FALLBACK_RATES;
  const checked = receipts.filter((x) => x.priceCheck);
  const overpaidHuf = checked.reduce(
    (s, x) => s + convert(x.priceCheck!.overpaid, x.currency, "HUF", r),
    0,
  );

  // From the checked receipts, or the latest one times 52.
  const latest = [...checked].sort((a, b) => b.date.localeCompare(a.date))[0];
  const year = latest
    ? yearly(
        { date: latest.date, overpaid: latest.priceCheck!.overpaid },
        checked.filter((x) => x !== latest).map((x) => ({ date: x.date, overpaid: x.priceCheck!.overpaid })),
        todayIso(),
      )
    : null;

  return { checked: checked.length, overpaidHuf, year };
}
