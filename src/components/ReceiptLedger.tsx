"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Pagination from "./Pagination";
import ReceiptStar from "./ReceiptStar";
import { useMoney } from "./useMoney";
import { usePagination } from "./usePagination";
import { useT } from "./useT";
import { chainName } from "@/lib/chains";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import { fmtDate } from "@/lib/i18n";
import { PAGE_SPECS } from "@/lib/pagination";
import { receiptId, type ParsedReceipt } from "@/lib/receipt";
import { samples } from "@/lib/samples";
import { allItems, todayIso } from "@/lib/spending";
import { yearly } from "@/lib/savings/report";
import { deleteReceipt, useReceipts } from "@/lib/store";
import type { StoredReceipt } from "@/lib/db";

type Row = ParsedReceipt & {
  id: string;
  savedAt: string;
  fileType: string | null;
};

const SAMPLE_IDS = new Set(samples.map((x) => receiptId(x.raw)));
const card =
  "rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900";

// Every uploaded receipt: this browser's copies (which carry stars and
// edits) merged with the server database (which knows the original file).
export default function ReceiptLedger() {
  const local = useReceipts();
  const [server, setServer] = useState<StoredReceipt[] | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const { fmt, rates } = useMoney();
  const { t, lang } = useT();

  useEffect(() => {
    let live = true;
    fetch("/api/receipts")
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => [])
      .then((list: StoredReceipt[]) => live && setServer(list));
    return () => {
      live = false;
    };
  }, []);

  const byId = new Map<string, Row>();
  for (const r of server ?? []) byId.set(r.id, r);
  for (const r of local) {
    byId.set(r.id, { ...r, fileType: byId.get(r.id)?.fileType ?? null });
  }
  const rows = [...byId.values()].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.savedAt.localeCompare(a.savedAt),
  );

  const r = rates ?? FALLBACK_RATES;
  const huf = (x: Row) => convert(x.total, x.currency, "HUF", r);
  const spentHuf = rows.reduce((s, x) => s + huf(x), 0);
  const checked = rows.filter((x) => x.priceCheck);
  const overpaidHuf = checked.reduce(
    (s, x) => s + convert(x.priceCheck!.overpaid, x.currency, "HUF", r),
    0,
  );

  // Yearly figure (F5): from the checked receipts, or the latest one times 52.
  const latest = [...checked].sort((a, b) => b.date.localeCompare(a.date))[0];
  const year = latest
    ? yearly(
        { date: latest.date, overpaid: latest.priceCheck!.overpaid },
        checked.filter((x) => x !== latest).map((x) => ({ date: x.date, overpaid: x.priceCheck!.overpaid })),
        todayIso(),
      )
    : null;

  const p = usePagination(rows.length, PAGE_SPECS.receipts, "receipt-ledger");
  const onPage = p.slice(rows);
  const monthKey = (x: Row) => x.date.slice(0, 7);
  const months = [...new Set(onPage.map(monthKey))].map((key) => {
    const inMonth = rows.filter((x) => monthKey(x) === key);
    return {
      key,
      label: monthLabel(key, lang),
      count: inMonth.length,
      totalHuf: inMonth.reduce((s, x) => s + huf(x), 0),
      rows: onPage.filter((x) => monthKey(x) === key),
    };
  });

  async function remove(id: string) {
    setConfirming(null);
    setMenu(null);
    setServer((list) => list?.filter((x) => x.id !== id) ?? list);
    setFailed(!(await deleteReceipt(id)));
  }

  if (rows.length === 0) {
    return server === null && local.length === 0 ? (
      <p className="text-stone-500">{t.ledger.loading}</p>
    ) : (
      <section className={`${card} p-8 text-center`}>
        <p className="text-lg font-semibold">{t.ledger.empty}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/scan"
            className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            {t.ledger.scan}
          </Link>
          <Link
            href="/scan?sample=1"
            className="text-sm font-medium text-emerald-700 underline dark:text-emerald-400"
          >
            {t.ledger.trySample}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t.ledger.receiptsLabel} value={String(rows.length)} />
        <Stat label={t.ledger.spent} value={fmt(spentHuf)} />
        <Stat
          label={t.ledger.overpaid}
          value={checked.length ? fmt(overpaidHuf) : t.ledger.overpaidNone}
          hint={t.ledger.overpaidHint(checked.length, rows.length)}
          muted={checked.length === 0}
        />
        <Stat
          label={t.savings.yearlyLabel}
          value={year ? `≈ ${fmt(year.amount)}` : t.savings.yearlyNone}
          hint={
            year
              ? year.basis === "own"
                ? t.savings.yearlyHint(year.receipts)
                : t.savings.yearlyWeekly(fmt(year.amount))
              : undefined
          }
          muted={!year}
        />
      </section>

      {failed && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {t.ledger.deleteFailed}
        </p>
      )}

      <div id="receipt-ledger" className="flex scroll-mt-20 flex-col gap-6">
        {months.map((m) => (
          <section key={m.key} className={`${card} p-2 sm:p-3`}>
            <h2 className="px-3 pt-2 pb-1 text-sm font-semibold text-stone-600 dark:text-stone-300">
              {t.ledger.month(m.label, m.count, fmt(m.totalHuf))}
            </h2>
            <ul className="divide-y divide-stone-100 dark:divide-stone-800">
              {m.rows.map((x) => {
                const items = allItems([x]);
                const warranties = items.filter((i) => i.guaranteeEnds).length;
                const isSample = SAMPLE_IDS.has(x.id);
                const file = isSample
                  ? { icon: "🧾", label: t.ledger.file.sample }
                  : x.fileType?.startsWith("image/")
                    ? { icon: "📷", label: t.ledger.file.photo }
                    : x.fileType === "application/pdf"
                      ? { icon: "📄", label: t.ledger.file.pdf }
                      : { icon: "📝", label: t.ledger.file.none };
                const shown = chainName(x.store);
                return (
                  <li key={x.id} className="py-1">
                    <div className="flex items-center gap-1">
                      <Link
                        href={`/receipts/${encodeURIComponent(x.id)}`}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-stone-50 dark:hover:bg-stone-800/60"
                      >
                        <span
                          title={file.label}
                          aria-label={file.label}
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-stone-100 text-lg dark:bg-stone-800"
                        >
                          {file.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2">
                            <span
                              className="truncate font-medium"
                              title={shown !== x.store ? x.store : undefined}
                            >
                              {shown}
                            </span>
                            <span className="text-xs text-stone-500">
                              {fmtDate(x.date, lang)} · {t.items(x.lines.length)}
                            </span>
                          </span>
                          <span className="mt-1 flex flex-wrap gap-1.5 text-xs empty:hidden">
                            {(x.source === "mock" || isSample) && (
                              <span
                                title={x.source === "mock" ? t.ledger.mockTitle : t.ledger.sampleTitle}
                                className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                              >
                                {t.ledger.mock}
                              </span>
                            )}
                            {!x.sumMatches && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                                ⚠ {t.ledger.sumOff}
                              </span>
                            )}
                            {warranties > 0 && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">
                                {t.ledger.warranties(warranties)}
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="shrink-0 text-right font-semibold tabular-nums">
                          {fmt(x.total, x.currency)}
                        </span>
                      </Link>
                      <ReceiptStar receipt={x} className="px-1" />
                      <button
                        onClick={() => {
                          setMenu(menu === x.id ? null : x.id);
                          setConfirming(null);
                        }}
                        aria-label={t.ledger.actions}
                        aria-expanded={menu === x.id}
                        className="shrink-0 rounded-lg px-2 py-2 text-lg leading-none text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                      >
                        ⋯
                      </button>
                    </div>
                    {menu === x.id && (
                      <div className="mx-3 mb-2 flex flex-wrap items-center justify-end gap-2 rounded-lg bg-stone-50 p-2 text-sm dark:bg-stone-800/50">
                        {confirming === x.id ? (
                          <>
                            <span>{t.ledger.deleteAsk(x.lines.length)}</span>
                            <button
                              onClick={() => remove(x.id)}
                              className="rounded-full bg-red-600 px-3 py-1 font-medium text-white hover:bg-red-700"
                            >
                              {t.ledger.deleteYes}
                            </button>
                            <button
                              onClick={() => setConfirming(null)}
                              className="rounded-full border border-stone-300 px-3 py-1 hover:bg-stone-100 dark:border-stone-600 dark:hover:bg-stone-700"
                            >
                              {t.ledger.deleteNo}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => setConfirming(x.id)}
                            className="rounded-full px-3 py-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                          >
                            {t.ledger.delete}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className={`${card} px-5 py-3 empty:hidden`}>
          <Pagination p={p} bare />
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  muted,
  wide,
}: {
  label: string;
  value: string;
  hint?: string;
  muted?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={`${card} p-4 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
      <p className="text-sm text-stone-500">{label}</p>
      <p
        className={`mt-1 font-bold tabular-nums ${
          muted ? "text-base text-stone-500" : "text-xl sm:text-2xl"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

function monthLabel(key: string, lang: "en" | "hu") {
  const [y, m] = key.split("-").map(Number);
  if (!y || !m) return key;
  return new Intl.DateTimeFormat(lang === "hu" ? "hu-HU" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}
