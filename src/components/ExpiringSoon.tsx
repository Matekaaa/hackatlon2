"use client";

import Link from "next/link";
import { returnWindow } from "@/lib/claim";
import { fmtDate, itemName } from "@/lib/i18n";
import { PAGE_SPECS } from "@/lib/pagination";
import { itemHref, todayIso, type Item } from "@/lib/spending";
import { warrantyStage } from "@/lib/warranty";
import { GuaranteeTag } from "./ItemTags";
import Pagination from "./Pagination";
import { ReturnChip } from "./ReturnCountdown";
import { usePagination } from "./usePagination";
import { useT } from "./useT";

const DAY = 86_400_000;

type Entry = {
  item: Item;
  kind: "return" | "guarantee";
  from: string; // start of the bar: delivery, or the guarantee's start
  ends: string; // last day
  color: string;
};

// What runs out soon, from a list of items: 14-day return periods still open
// (online orders), and guarantees with under a month left, paid and extra
// years included (the end date already counts them). Soonest first.
export function expiringSoon(items: Item[], today: string): Entry[] {
  const out: Entry[] = [];
  for (const item of items) {
    if (!item.guaranteeEnds) continue; // not a product (e.g. the delivery fee)
    const delivered = item.deliveredOn || item.receiptDeliveredOn;
    const w = returnWindow(delivered, today);
    if (w && w.level !== "expired")
      out.push({
        item,
        kind: "return",
        from: delivered!,
        ends: w.ends,
        color: w.level === "ok" ? "bg-emerald-500" : w.level === "soon" ? "bg-amber-500" : "bg-red-500",
      });
    const from = item.guarantee?.start ?? item.date ?? "";
    if (warrantyStage(from, item.guaranteeEnds, today) === "soon")
      out.push({ item, kind: "guarantee", from, ends: item.guaranteeEnds, color: "bg-red-500" });
  }
  return out.sort((a, b) => a.ends.localeCompare(b.ends));
}

// The Warranties page, between the claim help and the categories: what runs
// out soon, two or three at a time. Nothing shows when nothing does.
export default function ExpiringSoon({ items }: { items: Item[] }) {
  const { t, lang } = useT();
  const today = todayIso();
  const list = expiringSoon(items, today);
  const p = usePagination(list.length, PAGE_SPECS.expiringSoon, "expiring-soon");
  if (list.length === 0) return null;

  return (
    <section id="expiring-soon" aria-labelledby="expiring-soon-title" className="scroll-mt-20 rounded-[18px] bg-cell p-5 shadow-card">
      <h2 id="expiring-soon-title" className="text-title-2">
        {t.returnWindow.soonTitle}
      </h2>
      <ul className="mt-2 divide-y divide-sep/70">
        {p.slice(list).map(({ item, kind, from, ends, color }) => {
          const start = Date.parse(from);
          const share = Number.isNaN(start)
            ? 1
            : Math.min(1, Math.max(0, (Date.parse(today) - start) / (Date.parse(ends) - start + DAY)));
          const extra = item.extraWarranty?.years ? (item.extraWarranty.source === "receipt" ? t.returnWindow.paid : t.returnWindow.extra) : null;
          return (
            <li key={`${item.receiptId}#${item.index}:${kind}`}>
              <Link
                href={itemHref(item.category, item.receiptId!, item.index!)}
                data-testid="expiring-soon-item"
                data-kind={kind}
                className="-mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-3 transition-colors hover:bg-fill/60"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{itemName(item, lang)}</span>
                  {kind === "return" ? (
                    <ReturnChip deliveredOn={from} today={today} compact />
                  ) : (
                    <GuaranteeTag stage="soon" ends={ends} today={today} compact />
                  )}
                </span>
                <span className="text-sm text-label-2">
                  {kind === "return" ? t.returnWindow.by(fmtDate(ends, lang)) : t.returnWindow.guaranteeBy(fmtDate(ends, lang))}
                  {kind === "guarantee" && extra && ` · ${extra}`}
                </span>
                {/* The same bar as a guarantee's: from its start to the last day. */}
                <span className="flex items-center gap-2 text-xs text-label-2">
                  {!Number.isNaN(start) && <span className="whitespace-nowrap tabular-nums">{fmtDate(from, lang)}</span>}
                  <span
                    role="progressbar"
                    aria-label={kind === "return" ? t.returnWindow.barLabel : t.guarantee.barLabel}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(share * 100)}
                    className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full border border-label-3 bg-fill p-px sm:max-w-48"
                  >
                    <span className={`block h-full rounded-full ${color}`} style={{ width: `${share * 100}%` }} />
                  </span>
                  <span className="whitespace-nowrap tabular-nums">{fmtDate(ends, lang)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Pagination p={p} />
    </section>
  );
}
