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
    "rounded-[10px] bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint px-2 py-2";

  return (
    <div className="mt-4 flex flex-col gap-5">
      <div className="inline-flex w-fit rounded-full bg-fill p-1">
        {CURRENCIES.map((c) => (
          <button
            key={c}
            onClick={() => setCurrency(c)}
            className={`rounded-full px-4 py-1.5 text-sm transition ${
              currency === c
                ? "bg-cell text-label shadow-[0_1px_3px_#0000001f]"
                : "text-label hover:bg-fill-2"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-fill p-4">
        <h3 className="text-sm font-semibold">{t.settings.converter}</h3>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            aria-label={t.settings.converterAmount}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${select} w-32`}
          />
          <label htmlFor="conv-from" className="sr-only">
            {t.settings.converterFrom}
          </label>
          <select
            id="conv-from"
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
            className="pressable grid min-h-11 min-w-11 place-items-center rounded-full text-lg hover:bg-fill-2"
          >
            ⇄
          </button>
          <label htmlFor="conv-to" className="sr-only">
            {t.settings.converterTo}
          </label>
          <select
            id="conv-to"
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
        <p className="mt-3 text-xs text-label-2">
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
