"use client";

import { useEffect, useState } from "react";
import {
  convert,
  FALLBACK_RATES,
  formatMoney,
  type Rates,
} from "@/lib/currency";
import { useCurrency } from "@/lib/store";

let cached: Promise<Rates> | null = null;
const loadRates = () =>
  (cached ??= fetch("/api/rates")
    .then((r) => r.json() as Promise<Rates>)
    .catch(() => FALLBACK_RATES));

export function useRates() {
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => {
    loadRates().then(setRates);
  }, []);
  return rates;
}

// Formats an amount (in its receipt currency, HUF by default) in the
// currency picked in Settings, using live rates.
export function useMoney() {
  const currency = useCurrency();
  const rates = useRates();
  const fmt = (amount: number, from = "HUF") =>
    formatMoney(
      rates ? convert(amount, from, currency, rates) : amount,
      rates ? currency : (from as typeof currency),
    );
  return { fmt, currency, rates };
}
