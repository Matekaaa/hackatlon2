"use client";

import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { fmtDate } from "@/lib/i18n";
import { convert, CURRENCIES, formatMoney, type Currency } from "@/lib/currency";
import { setCurrency } from "@/lib/store";

export default function CurrencySettings() {
  const { currency, rates } = useMoney();
  const { t, lang } = useT();
  const [amount, setAmount] = useState("10000");
  const [from, setFrom] = useState<Currency>("HUF");
  const [to, setTo] = useState<Currency>("EUR");
  const n = Number(amount) || 0;

  const select =
    "rounded-lg border border-stone-300 bg-white px-2 py-2 dark:border-stone-700 dark:bg-stone-950";

  return (
    <div className="mt-4 flex flex-col gap-5">
      <div className="inline-flex w-fit rounded-full border border-stone-200 p-1 dark:border-stone-700">
        {CURRENCIES.map((c) => (
          <button
            key={c}
            onClick={() => setCurrency(c)}
            className={`rounded-full px-4 py-1.5 text-sm transition ${
              currency === c
                ? "bg-emerald-600 text-white"
                : "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-stone-50 p-4 dark:bg-stone-950">
        <h3 className="text-sm font-semibold">{t.settings.converter}</h3>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${select} w-32`}
          />
          <select
            value={from}
            onChange={(e) => setFrom(e.target.value as Currency)}
            className={select}
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button
            onClick={() => {
              setFrom(to);
              setTo(from);
            }}
            aria-label={t.settings.swap}
            className="px-2 text-lg"
          >
            ⇄
          </button>
          <select
            value={to}
            onChange={(e) => setTo(e.target.value as Currency)}
            className={select}
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <span className="text-lg font-semibold">
            ={" "}
            {rates ? formatMoney(convert(n, from, to, rates), to) : "…"}
          </span>
        </div>
        <p className="mt-3 text-xs text-stone-500">
          {!rates
            ? t.settings.loadingRates
            : rates.source === "live"
              ? t.settings.liveRates(
                  fmtDate(rates.date, lang),
                  formatMoney(convert(1, "EUR", "HUF", rates), "HUF"),
                  formatMoney(convert(1, "USD", "HUF", rates), "HUF"),
                )
              : t.settings.fallbackRates}
        </p>
      </div>
    </div>
  );
}
