"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ItemDetails, { type ItemEdits } from "./ItemDetails";
import { useMoney } from "./useMoney";
import { useStars } from "./useStars";
import { useT } from "./useT";
import { getCategory, groupOfKind, placeCategory } from "@/lib/categories";
import { categoryText, itemName } from "@/lib/i18n";
import { pickMatch } from "@/lib/match/pick";
import { allItems, itemHref, parseItemParam } from "@/lib/spending";
import { deleteLine, saveLineEdits, useReceipts, type LineEdits } from "@/lib/store";

// One item on its own page. Changes are kept as a draft until Save (or
// Discard), so switching between Consumables and Valuables does not make the
// item jump away. A save that moves it to another category opens it at its
// new address.
export default function ItemPage({ slug, param }: { slug: string; param: string }) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const { isStarred, toggle } = useStars();
  const router = useRouter();
  const receipts = useReceipts();
  const ref = parseItemParam(param);
  const receipt = ref ? receipts.find((r) => r.id === ref.receiptId) : undefined;
  const saved = receipt && ref ? receipt.lines[ref.index] : undefined;
  const [draft, setDraft] = useState<LineEdits | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  // The receipt with the draft applied: everything shown is worked out from it.
  const working =
    receipt && draft && ref
      ? {
          ...receipt,
          deliveredOn: draft.deliveredOn,
          lines: receipt.lines.map((l, i) => (i === ref.index ? draft.line : l)),
        }
      : receipt;
  const item = working && ref ? allItems([working])[ref.index] : undefined;
  const savedItem = receipt && ref ? allItems([receipt])[ref.index] : undefined;
  const dirty =
    draft != null &&
    saved != null &&
    (JSON.stringify(draft.line) !== JSON.stringify(saved) ||
      (draft.deliveredOn ?? null) !== (receipt?.deliveredOn ?? null));

  // An old link with another category: show the item at its own address.
  const home = savedItem?.category;
  const rid = ref?.receiptId;
  const idx = ref?.index;
  useEffect(() => {
    if (home && rid != null && idx != null && home !== slug && !dirty)
      router.replace(itemHref(home, rid, idx));
  }, [home, slug, dirty, rid, idx, router]);

  const category = getCategory(item?.category ?? slug) ?? getCategory(slug);
  const backName = category ? categoryText(category, lang).name : "";
  const back = (
    <Link href={`/categories/${category?.slug ?? slug}`} className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
      {t.item.back(backName)}
    </Link>
  );

  if (!receipt || !saved || !item || !ref) {
    // Nothing in the browser yet (first render) or the item is gone.
    return (
      <div className="flex flex-col gap-4">
        {back}
        {receipts.length > 0 && <p className="text-stone-600 dark:text-stone-400">{t.item.gone}</p>}
      </div>
    );
  }

  const change = (fn: (d: LineEdits) => LineEdits) => {
    setJustSaved(false);
    setDraft((d) => fn(d ?? { line: saved, deliveredOn: receipt.deliveredOn ?? null }));
  };
  const lineOf = (fn: (l: LineEdits["line"]) => LineEdits["line"]) =>
    change((d) => ({ ...d, line: fn(d.line) }));
  const edits: ItemEdits = {
    kind: (kind) =>
      lineOf((l) => ({
        ...l,
        kind,
        kindEdited: true,
        category: placeCategory(l.category, groupOfKind(kind)),
      })),
    category: (category) =>
      lineOf((l) => (l.extraWarranty?.source === "receipt" ? l : { ...l, category, edited: true })),
    extra: (years) =>
      lineOf((l) =>
        l.extraWarranty?.source === "receipt"
          ? l
          : { ...l, extraWarranty: years > 0 ? { years, source: "manual" as const } : null },
      ),
    used: (used) => lineOf((l) => ({ ...l, used, usedEdited: true })),
    delivered: (date) => change((d) => ({ ...d, deliveredOn: date })),
    match: (ean) =>
      change((d) => ({
        ...d,
        matchEan: ean,
        line: d.line.match ? { ...d.line, match: pickMatch(d.line.match, ean) } : d.line,
      })),
  };

  function save() {
    if (!draft || !ref) return;
    saveLineEdits(ref.receiptId, ref.index, draft);
    setDraft(null);
    setJustSaved(true);
    // The item's place after the save (kind and category decide it).
    const next = item!.category;
    if (next !== slug) router.replace(itemHref(next, ref.receiptId, ref.index));
  }

  const starred = isStarred(item);
  return (
    <div data-testid="item-page" className="flex flex-col gap-5 pb-24">
      {back}
      <div className="flex items-start gap-3">
        <button
          onClick={() => toggle(item)}
          aria-pressed={starred}
          aria-label={starred ? t.item.unstarItem : t.item.starItem}
          title={starred ? t.item.unstar : t.item.star}
          className={`text-3xl leading-8 ${starred ? "text-amber-500" : "text-stone-300 hover:text-amber-500 dark:text-stone-600"}`}
        >
          {starred ? "★" : "☆"}
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold break-words">{itemName(item, lang)}</h1>
          <p className="text-lg font-semibold tabular-nums">{fmt(item.lineTotal, item.currency)}</p>
        </div>
      </div>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
        <ItemDetails
          item={item}
          edits={edits}
          onDelete={() => {
            deleteLine(ref.receiptId, ref.index);
            router.push(`/categories/${savedItem?.category ?? slug}`);
          }}
        />
      </section>

      {justSaved && !dirty && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          ✓ {t.item.saved}
        </p>
      )}

      {dirty && (
        // Stays in view while scrolling, so Save is never out of reach.
        <div
          role="region"
          aria-label={t.item.unsaved}
          className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-lg dark:border-amber-700 dark:bg-amber-950"
        >
          <span className="text-sm font-medium text-amber-900 dark:text-amber-100">{t.item.unsaved}</span>
          <span className="flex gap-2">
            <button
              onClick={() => setDraft(null)}
              className="rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm hover:bg-stone-100 dark:border-stone-600 dark:bg-stone-900 dark:hover:bg-stone-800"
            >
              {t.item.discard}
            </button>
            <button
              onClick={save}
              className="rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              {t.item.save}
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
