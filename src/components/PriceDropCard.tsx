"use client";

import Link from "next/link";
import { fmtDate, itemName } from "@/lib/i18n";
import { allItems, itemHref } from "@/lib/spending";
import { askNotify } from "@/lib/notify";
import { setDropNotify, useDropNotify } from "@/lib/store";
import { useMoney } from "./useMoney";
import { usePriceDrops } from "./usePriceDrops";
import { useT } from "./useT";

// Home page card: products bought in the last 30 days that are cheaper now,
// with what to do about it (withdraw online, or ask the shop for the difference).
export default function PriceDropCard() {
  const { hits, dataDate, dismiss, hiddenCount, restoreHidden } = usePriceDrops();
  const { fmt } = useMoney();
  const { t, lang } = useT();
  const notifyOn = useDropNotify();
  if (!hits.length && !hiddenCount) return null;
  const showHidden = hiddenCount > 0 && (
    <button
      type="button"
      data-testid="show-hidden-drops"
      onClick={restoreHidden}
      className="text-xs font-medium underline-offset-4 hover:underline"
    >
      {t.priceDrops.showHidden(hiddenCount)}
    </button>
  );
  // Everything hidden: HomeAlerts shows the way back.
  if (!hits.length) return null;
  const real = hits.some((h) => h.source === "arfigyelo");
  return (
    <section
      data-testid="price-drop-card"
      className="rounded-[18px] bg-cell p-6 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-headline">{t.priceDrops.cardTitle(hits.length)}</h2>
        {!notifyOn && (
          <button
            type="button"
            onClick={async () => setDropNotify(await askNotify())}
            className="rounded-full bg-fill px-3 py-1 text-xs font-medium hover:bg-fill-2"
          >
            {t.priceDrops.notifyAsk}
          </button>
        )}
      </div>
      <p className="mt-1 text-subhead text-label-2">{t.priceDrops.cardText}</p>
      <ul className="mt-3 flex flex-col gap-3">
        {hits.slice(0, 5).map((h) => {
          const line = h.receipt.lines[h.index];
          // The cheaper item itself, not the receipt it is on.
          const item = allItems([h.receipt])[h.index];
          const href = item
            ? itemHref(item.category, h.receipt.id, h.index)
            : `/receipts/${encodeURIComponent(h.receipt.id)}`;
          return (
            <li
              key={h.key}
              data-testid="price-drop"
              className="rounded-[14px] bg-ground p-4 text-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">{line ? itemName(line, lang) : h.key}</span>
                <span className="font-semibold text-tint">
                  {t.priceDrops.saving(fmt(h.saving), Math.round(h.percent * 100))}
                </span>
              </div>
              <p className="mt-0.5 text-label-2">
                {t.priceDrops.paidNow(fmt(h.paidEach), fmt(h.nowEach), h.chain)}
                {h.quantity > 1 && ` · ${h.quantity}×`}
              </p>
              {h.elsewhere && (
                <p className="text-label-2">
                  {t.priceDrops.elsewhere(h.elsewhere.chain, fmt(h.elsewhere.price))}
                </p>
              )}
              {h.returnDaysLeft != null && h.returnDaysLeft > 0 && (
                <p className="mt-1">{t.priceDrops.returnOnline(h.returnDaysLeft)}</p>
              )}
              {(h.followed || h.source === "demo") && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  {h.followed && (
                    <span className="rounded-full bg-fill px-2 py-0.5 font-medium">
                      {t.priceDrops.followed}
                    </span>
                  )}
                  {h.source === "demo" && (
                    <span className="rounded-full bg-warn-soft px-2 py-0.5 font-medium text-warn">
                      {t.priceDrops.demo}
                    </span>
                  )}
                </div>
              )}
              {/* Under the tags on every screen: the link left, hide at the far right. */}
              <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                <Link
                  href={href}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {t.priceDrops.openItem}
                </Link>
                <button
                  type="button"
                  onClick={() => dismiss(h)}
                  className="text-label-2 underline-offset-4 hover:underline"
                >
                  {t.priceDrops.dismiss}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {real && dataDate && (
        <p className="mt-3 text-xs text-amber-800">
          {t.priceDrops.source(fmtDate(dataDate, lang))}
        </p>
      )}
      {showHidden && <p className="mt-3">{showHidden}</p>}
    </section>
  );
}
