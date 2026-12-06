import type { dict } from "@/lib/i18n";

// "Még 14 nap" / "3 months left": how much of a guarantee is left, as the
// tags, bars and list rows all say it.
export function guaranteeLeft(t: (typeof dict)["en"], ends: string, today: string): string {
  const daysLeft = Math.ceil((Date.parse(ends) - Date.parse(today)) / 86_400_000);
  return daysLeft <= 0
    ? t.guarantee.barExpired
    : daysLeft < 60
      ? t.guarantee.daysLeft(daysLeft)
      : t.guarantee.monthsLeft(Math.round(daysLeft / 30.44));
}
