"use client";

import Link from "next/link";
import { useState } from "react";
import MatchLine from "./MatchLine";
import { useT } from "./useT";
import { useStars } from "./useStars";
import { fmtDate, itemName } from "@/lib/i18n";
import { getCategory, groupOfKind } from "@/lib/categories";
import { chainName } from "@/lib/chains";
import { itemKey, todayIso, type Item } from "@/lib/spending";
import { togglePriceWatch, usePriceWatch } from "@/lib/store";
import { guaranteeDetail, guaranteeLabel } from "@/lib/warranty";
import type { Kind } from "@/lib/classify";
import GuaranteeBadge from "./GuaranteeBadge";
import GuaranteeBar from "./GuaranteeBar";
import { AddToCalendar } from "./AddToCalendar";
import TwinCard, { KindControl, useKindWhy, useLineKind } from "./TwinCard";
import CategorySelect from "./CategorySelect";
import RecallNotice from "./RecallNotice";

// What can be changed on an item. On the item page each of these changes a
// draft, which is only stored when the user presses Save.
export type ItemEdits = {
  kind: (k: Kind) => void;
  category: (slug: string) => void;
  extra: (years: number) => void;
  used: (used: boolean) => void;
  delivered: (date: string | null) => void;
  match: (ean: string | null) => void;
};

// Everything about one saved item: kind and category, the digital twin,
// guarantees, the price match, and links. Shown on the item page.
export default function ItemDetails({
  item: l,
  edits,
  onDelete,
}: {
  item: Item;
  edits: ItemEdits;
  onDelete: () => void;
}) {
  const { t, lang } = useT();
  const { isStarred, autoReason } = useStars();
  const watched = usePriceWatch();
  const kindOf = useLineKind();
  const whyOf = useKindWhy();
  const [confirming, setConfirming] = useState(false);
  const c = getCategory(l.category);
  const key = itemKey(l.receiptId!, l.index!);
  const today = todayIso();
  const starred = isStarred(l);
  const reason = starred ? autoReason(l) : null;
  const ended = l.guaranteeEnds != null && l.guaranteeEnds < today;
  const kind = kindOf(l, { date: l.date ?? today, currency: l.currency ?? "HUF" });
  const twin = kind.kind !== "consumable";

  // Paid or free extra warranty. A twin shows it inside its guarantee block.
  const extraRows = [
    l.coversName ? (
      <span key="w">
        {t.item.paidFor((lang === "hu" ? l.coversNameHu : null) || l.coversName || "")}
      </span>
    ) : null,
    l.extraWarranty?.source === "receipt" ? (
      <span key="p">
        {t.item.inclPaid(l.extraWarranty.years)}
      </span>
    ) : l.coversLine == null && (l.guaranteeEnds || c?.durable) ? (
      <span key="e">
        <FreeExtra years={l.extraWarranty?.years ?? 0} onChange={edits.extra} />
      </span>
    ) : null,
  ].filter(Boolean);

  // Each fact on its own row. Some are only for wider screens.
  const rows = [
    l.store && !twin ? (
      <span key="s" title={chainName(l.store) !== l.store ? l.store : undefined}>
        {chainName(l.store)}, {l.date ? fmtDate(l.date, lang) : ""}
      </span>
    ) : null,
    reason ? (
      <span key="a" className="hidden sm:block">
        {reason === "soon" ? t.item.autoStarredSoon : t.item.autoStarred}
      </span>
    ) : null,
    l.guaranteeEnds && !twin ? (
      ended ? (
        <span key="g" className="text-danger">
          {t.item.expired(guaranteeLabel(l, lang), fmtDate(l.guaranteeEnds, lang))}
        </span>
      ) : (
        <span key="g">
          <GuaranteeBadge type={l.guaranteeType} years={l.guaranteeYears} detail={guaranteeDetail(l, lang)} />
          {/* The bar shows the end date on wider screens. */}
          <span className={l.date ? "sm:hidden" : ""}> {t.item.until(fmtDate(l.guaranteeEnds, lang))}</span>
        </span>
      )
    ) : null,
    ...(twin ? [] : extraRows),
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-3 text-sm text-label">
      <div className="font-mono text-xs text-label-2">
        {l.rawName}
        {l.quantity !== 1 && ` × ${l.quantity}`}
      </div>
      {kind.why !== "not_product" && (
        <KindControl
          value={kind.kind}
          name={itemName(l, lang)}
          // The twin card below already names the IM list entry, so the
          // plain "it's on the IM list" reason is not repeated here.
          why={twin && kind.why === "type" ? "" : whyOf(kind, l.guarantee)}
          onChange={edits.kind}
        />
      )}
      <CategorySelect
        value={l.category}
        group={groupOfKind(kind.kind)}
        onChange={edits.category}
        label={t.item.categoryOf(itemName(l, lang))}
        disabled={l.extraWarranty?.source === "receipt"}
        className="max-w-sm self-start bg-cell"
      />
      {twin && (
        <TwinCard item={l} kind={kind} onUsed={edits.used} onDelivered={edits.delivered} extra={extraRows.length ? extraRows : undefined} />
      )}
      {rows}
      {l.match && <MatchLine match={l.match} line={l} onPick={edits.match} />}
      {l.guaranteeEnds && l.date && !twin && (
        <GuaranteeBar from={l.date} to={l.guaranteeEnds} today={today} />
      )}
      {l.guaranteeEnds && !ended && (
        <div className="hidden sm:block">
          <AddToCalendar item={l} />
        </div>
      )}
      <RecallNotice itemKey={key} />

      {/* Actions, one per line, all in the same link style. */}
      <div className="mt-1 flex flex-col items-start gap-2 border-t border-sep pt-3">
        <Link
          href={`/receipts/${encodeURIComponent(l.receiptId!)}`}
          className="font-medium text-tint hover:underline"
        >
          {t.item.viewReceipt}
        </Link>
        {l.lineTotal > 0 && (l.currency ?? "HUF") === "HUF" &&
          (starred ? (
            <span className="text-label-2">{t.priceDrops.watchStarred}</span>
          ) : (
            <button
              type="button"
              onClick={() => togglePriceWatch(key)}
              aria-pressed={watched.includes(key)}
              className={`text-left font-medium hover:underline ${watched.includes(key) ? "text-label-2" : "text-tint"}`}
            >
              {watched.includes(key) ? t.priceDrops.watching : t.priceDrops.watch}
            </button>
          ))}
        {confirming ? (
          <span className="flex flex-wrap items-center gap-2">
            <span>{t.item.deleteAsk}</span>
            <button
              onClick={onDelete}
              className="pressable rounded-full bg-danger px-3 py-1 font-medium text-white hover:brightness-110"
            >
              {t.item.deleteYes}
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="pressable rounded-full bg-fill px-3 py-1 hover:bg-fill-2"
            >
              {t.item.deleteNo}
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="font-medium text-danger hover:underline"
          >
            {t.item.delete}
          </button>
        )}
      </div>
    </div>
  );
}

// The optional sub-question for a free extra from the store or manufacturer.
// Only offered when the receipt has no paid warranty for the product, so the
// same extra years can never be entered twice.
function FreeExtra({
  years,
  onChange,
}: {
  years: number;
  onChange: (years: number) => void;
}) {
  const [open, setOpen] = useState(years > 0);
  const { t } = useT();
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="text-tint hover:underline"
      >
        {years > 0 ? `${t.item.freeAsk} +${t.guarantee.years(years)}` : t.item.freeAsk}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <label className="whitespace-nowrap">
        {t.item.freeLabel}{" "}
        <select
          value={years}
          onChange={(e) => onChange(Number(e.target.value))}
          className="rounded-md bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint px-1"
        >
          {[0, 1, 2, 3, 4, 5].map((y) => (
            <option key={y} value={y}>
              {y === 0 ? t.item.none : `+${t.guarantee.years(y)}`}
            </option>
          ))}
        </select>
      </label>
      <button
        onClick={() => setOpen(false)}
        aria-expanded
        className="text-label-2 underline hover:text-label"
      >
        {t.item.hide}
      </button>
    </span>
  );
}
