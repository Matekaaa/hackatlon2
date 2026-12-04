export const CURRENCIES = ["HUF", "EUR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

// How many units of each currency one HUF buys.
export type Rates = {
  perHuf: Record<Currency, number>;
  date: string;
  source: "live" | "fallback";
};

// Used only when the rate service cannot be reached. Shown as "fallback".
export const FALLBACK_RATES: Rates = {
  perHuf: { HUF: 1, EUR: 1 / 370, USD: 1 / 342 }, // approx. Dec 2026
  date: "fallback",
  source: "fallback",
};

export function convert(
  amount: number,
  from: string,
  to: Currency,
  rates: Rates,
) {
  const fromRate = rates.perHuf[from as Currency];
  if (!fromRate) return amount; // unknown currency: show as is
  return (amount / fromRate) * rates.perHuf[to];
}

export function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat(currency === "HUF" ? "hu-HU" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "HUF" ? 0 : 2,
  }).format(amount);
}
