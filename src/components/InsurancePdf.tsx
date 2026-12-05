"use client";

import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { fmtDate, itemName, type Dict, type Lang } from "@/lib/i18n";
import { chainName } from "@/lib/chains";
import { allItems, itemKey, todayIso, toHuf, type Item } from "@/lib/spending";
import { buildInsurancePdf, downloadPdf, insuranceFileName, type PdfFonts } from "@/lib/insurancePdf";
import { useReceipts } from "@/lib/store";

// Idea #42: a PDF of the ticked items for the home insurer. The library
// holds the picking state; this file has the button that starts it, the
// line above the lists while picking, and the bar with the download.

export const keyOf = (i: Item) => itemKey(i.receiptId!, i.index!);

// "📄 Insurance PDF…", beside the sort control.
export function InsuranceStart({ onClick }: { onClick: () => void }) {
  const { t } = useT();
  return (
    <button
      onClick={onClick}
      title={t.insurance.pickTitle}
      className="rounded-full border border-emerald-600 px-3 py-1 text-sm font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
    >
      {t.insurance.pick}
    </button>
  );
}

// Shown above the lists while picking: what to do, and select all / none.
export function InsuranceIntro({
  picked,
  shown,
  onChange,
}: {
  picked: string[];
  shown: string[]; // keys of every item the search and filters show
  onChange: (keys: string[]) => void;
}) {
  const { t } = useT();
  const allShown = shown.length > 0 && shown.every((k) => picked.includes(k));
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
      <p className="min-w-0 flex-1 basis-64">{t.insurance.intro}</p>
      <button
        onClick={() =>
          onChange(allShown ? picked.filter((k) => !shown.includes(k)) : [...new Set([...picked, ...shown])])
        }
        disabled={shown.length === 0}
        className="rounded-full border border-emerald-600 bg-white px-3 py-1 text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 dark:bg-transparent dark:text-emerald-200 dark:hover:bg-emerald-900"
      >
        {allShown ? t.insurance.selectNone : t.insurance.selectShown(shown.length)}
      </button>
      {picked.length > 0 && !allShown && (
        <button onClick={() => onChange([])} className="text-emerald-800 underline dark:text-emerald-200">
          {t.insurance.selectNone}
        </button>
      )}
    </div>
  );
}

// Sticks to the bottom of the screen while picking: count, total, buttons.
export function InsuranceBar({
  picked,
  order,
  onCancel,
}: {
  picked: string[];
  order: (items: Item[]) => Item[]; // the library's sort
  onCancel: () => void;
}) {
  const { t, lang } = useT();
  const { fmt, rates, currency } = useMoney();
  const receipts = useReceipts();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const items = order(allItems(receipts).filter((i) => picked.includes(keyOf(i))));
  const total = fmt(items.reduce((s, i) => s + toHuf(i, rates), 0));

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const fonts = await loadFonts();
      const today = todayIso();
      const bytes = buildInsurancePdf(
        insuranceDoc(items, { t, lang, fmt, total, currency, today }),
        fonts,
      );
      downloadPdf(insuranceFileName(t.insurance.file, today), bytes);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur dark:border-stone-700 dark:bg-stone-900/95">
      <div className="text-sm">
        <span className="font-semibold" data-testid="insurance-count">
          {t.insurance.selected(items.length)}
        </span>
        {items.length > 0 && (
          <span className="text-stone-500">
            {" · "}
            {t.insurance.total}: <span data-testid="insurance-total">{total}</span>
          </span>
        )}
        {failed && <span className="ml-2 text-red-600 dark:text-red-400">{t.insurance.failed}</span>}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={onCancel}
          className="rounded-full border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100 dark:border-stone-600 dark:hover:bg-stone-800"
        >
          {t.insurance.cancel}
        </button>
        <button
          onClick={download}
          disabled={items.length === 0 || busy}
          title={t.insurance.downloadTitle}
          className="rounded-full bg-emerald-600 px-4 py-1 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
        >
          {busy ? t.insurance.making : t.insurance.download}
        </button>
      </div>
    </div>
  );
}

// The two fonts the PDF embeds (25 kB each), fetched on the first download.
let fonts: Promise<PdfFonts> | null = null;
function loadFonts() {
  const get = (f: string) =>
    fetch(`/fonts/${f}`).then((r) => {
      if (!r.ok) throw new Error(f);
      return r.arrayBuffer().then((b) => new Uint8Array(b));
    });
  fonts ??= Promise.all([get("pdf-regular.ttf"), get("pdf-bold.ttf")]).then(([regular, bold]) => ({ regular, bold }));
  fonts.catch(() => (fonts = null));
  return fonts;
}

// Everything the PDF says, in the app's language and currency.
function insuranceDoc(
  items: Item[],
  o: {
    t: Dict;
    lang: Lang;
    fmt: (amount: number, from?: string) => string;
    total: string;
    currency: string;
    today: string;
  },
) {
  const { t, lang } = o;
  const i = t.insurance;
  return {
    title: i.title,
    subtitle: i.subtitle,
    createdLabel: i.created,
    created: fmtDate(o.today, lang),
    countLabel: i.count,
    totalLabel: i.total,
    total: o.total,
    columns: i.cols,
    rows: items.map((l) => {
      const ended = l.guaranteeEnds != null && l.guaranteeEnds < o.today;
      return {
        name: l.quantity !== 1 ? `${itemName(l, lang)} (${i.qty(l.quantity)})` : itemName(l, lang),
        store: l.store ? chainName(l.store) : "",
        date: l.date ? fmtDate(l.date, lang) : "",
        price: o.fmt(l.lineTotal, l.currency),
        guarantee: l.guaranteeEnds
          ? ended
            ? i.expired(fmtDate(l.guaranteeEnds, lang))
            : fmtDate(l.guaranteeEnds, lang)
          : i.noGuarantee,
        expired: ended,
      };
    }),
    note: i.note(o.currency),
    page: i.page,
    docTitle: `${i.title} – ${o.today}`,
  };
}
