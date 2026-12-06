"use client";

import { useMoney } from "./useMoney";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import { todayIso } from "@/lib/spending";
import { regularOf, yearly } from "@/lib/savings/report";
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

  // Consumables only, from the checked receipts, or the latest one times 52.
  // None when nothing that gets bought again was cheaper elsewhere.
  const latest = [...checked].sort((a, b) => b.date.localeCompare(a.date))[0];
  const y = latest
    ? yearly(
        { date: latest.date, overpaid: regularOf(latest.priceCheck!) },
        checked.filter((x) => x !== latest).map((x) => ({ date: x.date, overpaid: regularOf(x.priceCheck!) })),
        todayIso(),
      )
    : null;
  const year = y && y.amount > 0 ? y : null;

  // Kept items cheaper elsewhere now: one-off, never annualised.
  const onTableHuf = checked.reduce(
    (s, x) => s + convert(x.priceCheck!.oneOff ?? 0, x.currency, "HUF", r),
    0,
  );

  return { checked: checked.length, overpaidHuf, year, onTableHuf };
}
