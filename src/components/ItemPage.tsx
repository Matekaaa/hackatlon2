"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ItemDetails, { type ItemEdits } from "./ItemDetails";
import { useMoney } from "./useMoney";
import { useStars } from "./useStars";
import { useT } from "./useT";
import Icon from "./Icon";
import { getCategory, groupOfKind, placeCategory } from "@/lib/categories";
import { categoryText, itemName } from "@/lib/i18n";
import { pickMatch } from "@/lib/match/pick";
import { allItems, itemHref, parseItemParam, savedLine } from "@/lib/spending";
import { deleteLine, getKindOpts, saveLineEdits, useReceipts, type ItemView, type LineEdits } from "@/lib/store";
import ViewSwitch from "./ViewSwitch";
import { useOpeningView } from "./ItemViewSetting";
import { lineKind, type Kind } from "@/lib/classify";

// One item on its own page. It opens read-only; Edit shows the controls in
// place. Changes are kept as a draft until Save (or Discard), so switching
// between Consumables and Valuables does not make the item jump away. A save
// that moves it to another category opens it at its new address.
// A drink edited on its proof card is pinned as a Valuable (a collectible).
const keepCollectible = <L extends { kind?: Kind; kindEdited?: boolean }>(l: L): L => ({
  ...l,
  kind: l.kind && l.kind !== "consumable" ? l.kind : "durable",
  kindEdited: true,
});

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
  const [editing, setEditing] = useState(false);
  // The view from Settings; the switch here changes it for this visit only.
  const preferred = useOpeningView();
  const [viewHere, setViewHere] = useState<ItemView | null>(null);
  const view = viewHere ?? preferred;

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
    <Link href={`/categories/${category?.slug ?? slug}`} className="text-sm text-tint hover:underline">
      {t.item.back(backName)}
    </Link>
  );

  if (!receipt || !saved || !item || !ref) {
    // Nothing in the browser yet (first render) or the item is gone.
    return (
      <div className="flex flex-col gap-4">
        {back}
        {receipts.length > 0 && <p className="text-label-2 dark:text-label-3">{t.item.gone}</p>}
      </div>
    );
  }

  const change = (fn: (d: LineEdits) => LineEdits) => {
    setJustSaved(false);
    setDraft((d) => fn(d ?? { line: saved, deliveredOn: receipt.deliveredOn ?? null }));
  };
  const lineOf = (fn: (l: LineEdits["line"]) => LineEdits["line"]) =>
    change((d) => ({ ...d, line: fn(d.line) }));
  // What the saved item is without the user's edits (scan, price, label).
  const savedKind = lineKind(savedLine({ ...saved, kindEdited: false }), receipt, getKindOpts()).kind;
  const edits: ItemEdits = {
    kind: (kind) =>
      lineOf((l) => ({
        ...l,
        kind,
        kindEdited: true,
        // Moved to Valuables by hand: a drink then skips the guarantee block
        // unless Settings says otherwise.
        madeValuable: kind !== "consumable" && (!!saved.madeValuable || savedKind === "consumable"),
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
    // Set on a collectible: it stays one whatever the new value (0 = cleared,
    // so the label is not read again).
    vintage: (vintage) => lineOf((l) => ({ ...keepCollectible(l), vintage: vintage ?? 0 })),
    age: (ageYears) => lineOf((l) => ({ ...keepCollectible(l), ageYears: ageYears ?? 0 })),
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
    setEditing(false);
    setJustSaved(true);
    // The item's place after the save (kind and category decide it).
    const next = item!.category;
    if (next !== slug) router.replace(itemHref(next, ref.receiptId, ref.index));
  }

  const starred = isStarred(item);
  return (
    <div data-testid="item-page" className="flex flex-col gap-5 pb-24">
      {back}
      <div className="flex flex-col gap-1">
        <h1 className="text-large-title break-words">{itemName(item, lang)}</h1>
        {/* The price, and on the same line at the right: view, star, edit. */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="text-lg font-semibold tabular-nums">{fmt(item.lineTotal, item.currency)}</p>
          <div className="flex shrink-0 items-center gap-1">
            {/* Editing always shows everything, so the switch steps aside. */}
            {!editing && <ViewSwitch value={view} onChange={setViewHere} />}
            <button
              onClick={() => toggle(item)}
              aria-pressed={starred}
              aria-label={starred ? t.item.unstarItem : t.item.starItem}
              title={starred ? t.item.unstar : t.item.star}
              className={`pressable grid h-10 w-10 place-items-center rounded-full transition-colors ${starred ? "text-label" : "text-label-3 hover:text-label"}`}
            >
              <Icon name="star" size={24} filled={starred} />
            </button>
            {/* While there are unsaved changes the bar below carries the way out. */}
            {!dirty && (
              <button
                type="button"
                onClick={() => {
                  setJustSaved(false);
                  setEditing(!editing);
                }}
                className={`pressable rounded-full px-4 py-1.5 text-sm font-medium ${
                  editing ? "bg-tint text-white hover:brightness-110 dark:text-black" : "bg-fill text-label hover:bg-fill-2"
                }`}
              >
                {editing ? t.item.done : t.item.edit}
              </button>
            )}
          </div>
        </div>
      </div>

      <ItemDetails
        item={item}
        edits={edits}
        editing={editing}
        compact={!editing && view === "compact"}
        onDelete={() => {
          deleteLine(ref.receiptId, ref.index);
          router.push(`/categories/${savedItem?.category ?? slug}`);
        }}
      />

      {justSaved && !dirty && (
        <p role="status" className="text-sm text-tint">
          ✓ {t.item.saved}
        </p>
      )}

      {dirty && (
        // Stays in view while scrolling, so Save is never out of reach, and
        // is solid so the page underneath never shows through it.
        <div
          role="region"
          aria-label={t.item.unsaved}
          data-testid="unsaved-bar"
          className="sticky bottom-[calc(1rem+var(--tabbar))] z-10 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-cell p-4 shadow-lg ring-1 ring-warn/60"
        >
          <span className="text-sm font-medium text-label">{t.item.unsaved}</span>
          <span className="flex gap-2">
            <button
              onClick={() => {
                // Discard throws the changes away and leaves editing.
                setDraft(null);
                setEditing(false);
              }}
              className="pressable rounded-full bg-fill px-4 py-1.5 text-sm hover:bg-fill-2"
            >
              {t.item.discard}
            </button>
            <button
              onClick={save}
              className="rounded-full pressable bg-tint px-4 py-1.5 text-sm font-medium text-white hover:brightness-110 dark:text-black"
            >
              {t.item.save}
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
