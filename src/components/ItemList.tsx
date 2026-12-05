"use client";

import Link from "next/link";
import MatchLine from "./MatchLine";
import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { categoryText, fmtDate, itemName } from "@/lib/i18n";
import { getCategory, groupOfKind } from "@/lib/categories";
import { chainName } from "@/lib/chains";
import { itemKey, todayIso, type Item } from "@/lib/spending";
import { deleteLine, setLineCategory, setLineExtraWarranty, setLineKind, setLineMatch, togglePriceWatch, usePriceWatch, useWarrantyAlertsEverywhere } from "@/lib/store";
import { useStars } from "./useStars";
import { guaranteeDetail, guaranteeLabel, warrantyStage } from "@/lib/warranty";
import GuaranteeBadge from "./GuaranteeBadge";
import GuaranteeBar from "./GuaranteeBar";
import { AddToCalendar } from "./AddToCalendar";
import TwinCard, { KindControl, useKindWhy, useLineKind } from "./TwinCard";
import CategorySelect from "./CategorySelect";

// Each row shows only the star, name and price. Clicking it opens the rest:
// receipt text, category, store and date, guarantee, and a link to the
// saved receipt it came from.
export default function ItemList({
  items,
  editWarranty,
  currentReceiptId,
  warrantyPage,
  select,
  cheaper,
}: {
  items: Item[];
  editWarranty?: boolean; // lets the user add extra warranty years
  // The receipt this list is shown on: its items get no "View receipt" link,
  // which would only lead back to the same page.
  currentReceiptId?: string;
  // Shown on a Warranties page: the "!" for guarantees running out always
  // shows here; elsewhere only if the setting allows it.
  warrantyPage?: boolean;
  // Picking items (for the calendar): a click selects or unselects the row
  // instead of opening it.
  select?: { selected: string[]; toggle: (key: string) => void };
  // On a receipt page: lines of that receipt that cost less at the savings
  // report's retailer, by line index. Shown as "→ 315 Ft at Lidl".
  cheaper?: Record<number, { cost: number; chain: string; similar: boolean }>;
}) {
  const { fmt } = useMoney();
  const { isStarred, autoReason, toggle } = useStars();
  const { t, lang } = useT();
  const [open, setOpen] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);
  const alertsEverywhere = useWarrantyAlertsEverywhere();
  const watched = usePriceWatch();
  const kindOf = useLineKind();
  const whyOf = useKindWhy();
  const showAlerts = warrantyPage || alertsEverywhere;
  // The clock is only read when some item has a guarantee date.
  const today = items.some((l) => l.guaranteeEnds) ? todayIso() : "";
  return (
    <ul className="divide-y divide-stone-100 dark:divide-stone-800">
      {items.map((l, i) => {
        const c = getCategory(l.category);
        const key =
          l.receiptId != null && l.index != null
            ? itemKey(l.receiptId, l.index)
            : `row-${i}`;
        const starred = isStarred(l);
        const expanded = open.includes(key);
        const soon =
          showAlerts && warrantyStage(l.date, l.guaranteeEnds, today) === "soon";
        const reason = starred ? autoReason(l) : null;
        const ended = l.guaranteeEnds != null && l.guaranteeEnds < today;
        // F6/F7: kept items and collectibles get a digital twin card, which
        // shows the store, dates and guarantees itself.
        const kind = expanded && l.date ? kindOf(l, { date: l.date, currency: l.currency ?? "HUF" }) : null;
        const twin = kind != null && kind.kind !== "consumable" && l.receiptId != null;
        const cmp =
          l.index != null && l.receiptId === currentReceiptId ? cheaper?.[l.index] : undefined;
        // Each fact on its own row. Some are only for wider screens.
        // Saved items pick their category here, from their group's list.
        const pickCategory = kind != null && l.receiptId != null && l.index != null;
        const rows = [
          c && !pickCategory ? (
            <Link key="c" href={`/categories/${c.slug}`} className="self-start hover:underline">
              {c.emoji} {categoryText(c, lang).name}
            </Link>
          ) : null,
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
          // The badge keeps showing the strongest cover; the twin card
          // below lists each guarantee with its own end date.
          l.guaranteeEnds ? (
            ended ? (
              <span key="g" className="text-red-600 dark:text-red-400">
                {t.item.expired(guaranteeLabel(l, lang), fmtDate(l.guaranteeEnds, lang))}
              </span>
            ) : (
              <span key="g">
                <GuaranteeBadge
                  type={l.guaranteeType}
                  years={l.guaranteeYears}
                  detail={guaranteeDetail(l, lang)}
                />
                {/* The bar shows the end date on wider screens. */}
                <span className={l.date ? "sm:hidden" : ""}>
                  {" "}
                  {t.item.until(fmtDate(l.guaranteeEnds, lang))}
                </span>
              </span>
            )
          ) : null,
          l.coversName ? (
            <span key="w" className="text-violet-700 dark:text-violet-300">
              {t.item.paidFor((lang === "hu" ? l.coversNameHu : null) || l.coversName || "")}
            </span>
          ) : null,
          l.extraWarranty?.source === "receipt" ? (
            <span key="p" className="text-violet-700 dark:text-violet-300">
              {t.item.inclPaid(l.extraWarranty.years)}
            </span>
          ) : editWarranty && l.receiptId != null && l.coversLine == null && (l.guaranteeEnds || c?.durable) ? (
            <span key="e">
              <FreeExtra
                years={l.extraWarranty?.years ?? 0}
                onChange={(y) => setLineExtraWarranty(l.receiptId!, l.index!, y)}
              />
            </span>
          ) : null,
        ].filter(Boolean);
        const picked = select?.selected.includes(key) ?? false;
        return (
          <li key={key} className="py-1 text-sm">
            <div className="flex items-center gap-2">
              {l.receiptId != null && (
                <button
                  onClick={() => toggle(l)}
                  aria-pressed={starred}
                  aria-label={starred ? t.item.unstarItem : t.item.starItem}
                  title={starred ? t.item.unstar : t.item.star}
                  className={`text-lg leading-5 ${
                    starred
                      ? "text-amber-500"
                      : "text-stone-300 hover:text-amber-500 dark:text-stone-600"
                  }`}
                >
                  {starred ? "★" : "☆"}
                </button>
              )}
              {select ? (
                <button
                  onClick={() => select.toggle(key)}
                  aria-pressed={picked}
                  className={`flex flex-1 items-center justify-between gap-4 rounded-lg px-2 py-1 text-left transition ${
                    picked
                      ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-400 dark:bg-emerald-900/40 dark:text-emerald-100 dark:ring-emerald-700"
                      : "hover:bg-stone-50 dark:hover:bg-stone-800/60"
                  }`}
                >
                  <span className="font-medium">{itemName(l, lang)}</span>
                  <span className="shrink-0">{fmt(l.lineTotal, l.currency)}</span>
                </button>
              ) : (
              <button
                onClick={() =>
                  setOpen((o) =>
                    o.includes(key) ? o.filter((x) => x !== key) : [...o, key],
                  )
                }
                aria-expanded={expanded}
                title={expanded ? t.item.hideDetails : t.item.details}
                className="flex flex-1 items-center justify-between gap-4 rounded-lg px-1 py-1 text-left hover:bg-stone-50 dark:hover:bg-stone-800/60"
              >
                <span className="font-medium">{itemName(l, lang)}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {soon && (
                    <span
                      role="img"
                      aria-label={t.guarantee.soonTitle}
                      title={t.guarantee.soonTitle}
                      className="grid h-4 w-4 place-items-center rounded-full bg-red-100 text-[10px] leading-none font-bold text-red-700 dark:bg-red-900/50 dark:text-red-300"
                    >
                      !
                    </span>
                  )}
                  <span className="flex flex-col items-end leading-tight">
                    {fmt(l.lineTotal, l.currency)}
                    {cmp && (
                      <span
                        data-testid="line-cheaper"
                        title={cmp.similar ? t.savings.similarMark : undefined}
                        className="text-[11px] font-medium whitespace-nowrap text-emerald-700 dark:text-emerald-400"
                      >
                        {t.savings.lineCheaper(`${cmp.similar ? "≈ " : ""}${fmt(cmp.cost)}`, cmp.chain)}
                      </span>
                    )}
                  </span>
                  <span
                    aria-hidden
                    className={`text-xs text-stone-400 transition-transform ${expanded ? "" : "-rotate-90"}`}
                  >
                    ▾
                  </span>
                </span>
              </button>
              )}
            </div>
            {expanded && !select && (
              <div className="mt-1 mb-2 ml-7 flex flex-col gap-2 rounded-lg bg-stone-50 p-4 text-xs text-stone-600 dark:bg-stone-800/50 dark:text-stone-300">
                <div className="font-mono text-stone-500">
                  {l.rawName}
                  {l.quantity !== 1 && ` × ${l.quantity}`}
                </div>
                {kind && kind.why !== "not_product" && l.receiptId != null && (
                  <KindControl
                    value={kind.kind}
                    name={itemName(l, lang)}
                    why={whyOf(kind, l.guarantee)}
                    onChange={(k) => setLineKind(l.receiptId!, l.index!, k)}
                  />
                )}
                {pickCategory && (
                  <CategorySelect
                    value={l.category}
                    group={groupOfKind(kind.kind)}
                    onChange={(slug) => setLineCategory(l.receiptId!, l.index!, slug)}
                    label={t.item.categoryOf(itemName(l, lang))}
                    disabled={l.extraWarranty?.source === "receipt"}
                    className="max-w-sm self-start bg-white"
                  />
                )}
                {twin && <TwinCard item={l} kind={kind} currentReceiptId={currentReceiptId} />}
                {rows}
                {l.match && (
                  <MatchLine
                    match={l.match}
                    line={l}
                    onPick={
                      l.receiptId != null && l.index != null
                        ? (ean) => setLineMatch(l.receiptId!, l.index!, ean)
                        : undefined
                    }
                  />
                )}
                {l.guaranteeEnds && l.date && !twin && (
                  <GuaranteeBar from={l.date} to={l.guaranteeEnds} today={today} />
                )}
                {l.guaranteeEnds && !ended && (
                  <div className="mt-1 hidden sm:block">
                    <AddToCalendar item={l} />
                  </div>
                )}
                {l.receiptId != null && (
                  <div
                    className={`mt-1 flex flex-wrap items-center gap-2 ${
                      l.receiptId === currentReceiptId ? "justify-end" : "justify-between"
                    }`}
                  >
                    {l.receiptId !== currentReceiptId && (
                    <Link
                      href={`/receipts/${encodeURIComponent(l.receiptId)}`}
                      className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      🧾 {t.item.viewReceipt}
                    </Link>
                    )}
                    {l.lineTotal > 0 && (l.currency ?? "HUF") === "HUF" && (
                      starred ? (
                        <span className="text-xs text-stone-500">{t.priceDrops.watchStarred}</span>
                      ) : (
                        <button
                          onClick={() => togglePriceWatch(key)}
                          aria-pressed={watched.includes(key)}
                          className={`rounded-full border px-2 py-0.5 text-xs ${
                            watched.includes(key)
                              ? "border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
                              : "border-stone-300 hover:bg-stone-100 dark:border-stone-600 dark:hover:bg-stone-800"
                          }`}
                        >
                          {watched.includes(key) ? t.priceDrops.watching : t.priceDrops.watch}
                        </button>
                      )
                    )}
                    {confirming === key ? (
                      <span className="flex items-center gap-2">
                        <span>{t.item.deleteAsk}</span>
                        <button
                          onClick={() => {
                            deleteLine(l.receiptId!, l.index!);
                            setConfirming(null);
                            // Later items move up one place; close them all.
                            setOpen([]);
                          }}
                          className="rounded-full bg-red-600 px-3 py-1 font-medium text-white hover:bg-red-700"
                        >
                          {t.item.deleteYes}
                        </button>
                        <button
                          onClick={() => setConfirming(null)}
                          className="rounded-full border border-stone-300 px-3 py-1 hover:bg-stone-100 dark:border-stone-600 dark:hover:bg-stone-700"
                        >
                          {t.item.deleteNo}
                        </button>
                      </span>
                    ) : (
                      <button
                        onClick={() => setConfirming(key)}
                        className="rounded-full px-2 py-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                      >
                        {t.item.delete}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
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
  // Always collapsible, whether or not anything was picked.
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="text-emerald-700 hover:underline dark:text-emerald-400"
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
        className="rounded border border-stone-200 bg-transparent px-1 dark:border-stone-700"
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
      className="text-stone-500 underline hover:text-stone-800 dark:hover:text-stone-200"
    >
      {t.item.hide}
    </button>
    </span>
  );
}
