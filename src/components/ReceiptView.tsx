"use client";

import { useEffect, useRef, useState } from "react";
import SavingsReport from "./SavingsReport";
import ItemList from "./ItemList";
import Pagination from "./Pagination";
import ReceiptStar from "./ReceiptStar";
import { usePagination } from "./usePagination";
import { PAGE_SPECS } from "@/lib/pagination";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { fmtDate } from "@/lib/i18n";
import { allItems } from "@/lib/spending";
import { fetchSavings, savingsFresh, type SavingsResult } from "@/lib/savings/client";
import { matchSig } from "@/lib/match/pick";
import { setReceiptSavings, useReceipts } from "@/lib/store";
import type { StoredReceipt } from "@/lib/db";

const card =
  "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// One saved receipt: the original file from the server database, and its
// items. Items come from this browser's copy when it has one, so stars and
// corrected categories show; otherwise from the database.
export default function ReceiptView({ id: rawId }: { id: string }) {
  const id = decode(rawId);
  const local = useReceipts().find((r) => r.id === id);
  const [server, setServer] = useState<StoredReceipt | null | undefined>();
  const { fmt } = useMoney();
  const { t, lang } = useT();

  useEffect(() => {
    let live = true;
    fetch(`/api/receipts/${encodeURIComponent(id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((r) => live && setServer(r));
    return () => {
      live = false;
    };
  }, [id]);

  const [fresh, setFresh] = useState<SavingsResult | null>(null);
  const [savingsStatus, setSavingsStatus] = useState<"no_data" | undefined>();
  const base = local ?? server;
  const receipt = base && fresh ? { ...base, ...fresh } : base;
  const checked = useRef("");

  // Savings (F5): compute them for a receipt that has matches but no report,
  // or whose report is older than the loaded Árfigyelő table, and save them.
  useEffect(() => {
    if (!base || !base.lines.some((l) => l.match)) return;
    const key = `${id}|${base.lines.length}|${base.savings?.dataDate ?? ""}|${matchSig(base.lines)}`;
    if (checked.current === key) return;
    checked.current = key;
    fetchSavings(base).then((res) => {
      if (res === "no_data") return setSavingsStatus("no_data");
      if (!res) return;
      const same =
        savingsFresh(base) && base.savings?.dataDate === res.savings.dataDate;
      if (same) return;
      setFresh(res);
      if (local) setReceiptSavings(id, res);
      else
        fetch(`/api/receipts/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...base, ...res }),
        }).catch(() => {});
    });
  }, [base, id, local]);
  const items = receipt ? allItems([{ ...receipt, id }]) : [];
  const p = usePagination(items.length, PAGE_SPECS.items, "receipt-items");
  if (!receipt) {
    return (
      <p className="text-stone-600 dark:text-stone-400">
        {server === undefined ? t.receipt.loading : t.receipt.notFound}
      </p>
    );
  }
  // Lines that cost less at the savings report's retailer (shown on the line).
  const best = receipt.savings?.state === "ok" ? receipt.savings.best : null;
  const cheaper = best
    ? Object.fromEntries(
        best.items
          .filter((it) => it.cost < it.paid)
          .map((it) => [it.index, { cost: it.cost, chain: best.chain, similar: it.kind !== "same" }]),
      )
    : undefined;
  const fileUrl = `/api/receipts/${encodeURIComponent(id)}/file`;
  const fileType = server?.fileType;

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-sm text-stone-500">🧾 {t.receipt.title}</p>
        <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold">
          <ReceiptStar receipt={{ ...receipt, id }} className="text-3xl leading-8" />
          {receipt.store}
        </h1>
        <p className="mt-1 text-stone-600 dark:text-stone-400">
          {fmtDate(receipt.date, lang)} · {t.receipt.total}{" "}
          <span className="font-semibold">{fmt(receipt.total, receipt.currency)}</span>
          {server && ` · ${t.receipt.scanned(fmtDate(server.savedAt.slice(0, 10), lang))}`}
        </p>
      </section>

      {receipt.savings || savingsStatus ? (
        <SavingsReport receipt={receipt} id={id} status={receipt.savings ? undefined : savingsStatus} />
      ) : null}

      <div className="grid gap-6 md:grid-cols-[260px_minmax(0,1fr)]">
        <section className={`${card} self-start`}>
          <h2 className="font-semibold">{t.receipt.original}</h2>
          {fileType?.startsWith("image/") ? (
            <a href={fileUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fileUrl}
                alt={t.receipt.original}
                className="mt-3 w-full rounded-lg border border-stone-200 dark:border-stone-800"
              />
            </a>
          ) : fileType ? (
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-emerald-700 underline dark:text-emerald-400"
            >
              📄 {t.receipt.openFile}
            </a>
          ) : (
            <p className="mt-2 text-sm text-stone-500">
              {server === undefined ? t.receipt.loading : t.receipt.noFile}
            </p>
          )}
        </section>

        <section id="receipt-items" className={`${card} min-w-0 scroll-mt-20`}>
          <h2 className="font-semibold">{t.receipt.items}</h2>
          <div className="mt-2">
            <ItemList items={p.slice(items)} editWarranty currentReceiptId={id} cheaper={cheaper} />
          </div>
          <Pagination p={p} />
        </section>
      </div>
    </div>
  );
}
