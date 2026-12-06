"use client";

import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { priceCheckOf, regularOf, yearly } from "@/lib/savings/report";
import type { ParsedReceipt } from "@/lib/receipt";
import { useReceipts } from "@/lib/store";
import { todayIso } from "@/lib/spending";
import { itemName } from "@/lib/i18n";
import Icon, { Tile } from "./Icon";
import { useAutoOpen } from "./Collapsible";

export type SavingsStatus = "running" | "no_data" | "failed";

// The savings check of one receipt (PRD F5): the one other retailer that
// would make the whole basket cheapest, what it would save, and a yearly
// figure, and the items that are cheaper there ("389 Ft → 315 Ft").
export default function SavingsReport({
  receipt,
  id,
  status,
}: {
  receipt: ParsedReceipt;
  id: string | null; // saved id, to leave this receipt out of the yearly sum
  status?: SavingsStatus;
}) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const local = useReceipts();
  const itemsFold = useAutoOpen();
  const r = receipt.savings;
  const note = (text: string, busy?: boolean) => (
    <p
      data-testid="savings-status"
      role={busy ? "status" : undefined}
      className={`flex items-center gap-3 rounded-[18px] bg-cell p-4 text-subhead text-label-2 ${
        busy ? "animate-pulse motion-reduce:animate-none" : ""
      }`}
    >
      <Tile icon="tag" color="#34c759" />
      {text}
    </p>
  );

  if (status === "running") return note(t.savings.checking, true);
  if (status === "no_data") return note(t.savings.empty.noData);
  if (status === "failed") return note(t.savings.empty.failed);
  // No grocery lines were looked up: nothing to compare, so no card at all.
  if (!r || r.state === "noMatches") return null;

  const best = r.state === "ok" ? r.best : null;
  const others = local
    .filter((x) => x.id !== id && x.priceCheck && x.currency === "HUF")
    .map((x) => ({ date: x.date, overpaid: regularOf(x.priceCheck!) }));
  // Yearly: consumable lines only (no one buys a TV every week).
  const regular = r.regular?.saving ?? 0;
  const y = best && regular > 0 && priceCheckOf(r)
    ? yearly({ date: receipt.date, overpaid: regular }, others, todayIso())
    : null;
  const year = y && y.amount > 0 ? y : null;
  // Kept items cheaper elsewhere now: one-off.
  const onTable = best && r.oneOff && r.oneOff.saving > 0 ? r.oneOff : null;

  // The price date and source: folded into "How we priced it" when there is
  // a saving, under the card otherwise.
  const dates = (
    <>
      {!best && r.staleDays > 0 && <p>{t.savings.stale(r.dataDate ?? "", r.receiptDate)}</p>}
      <p>{t.savings.source(r.dataDate)}</p>
    </>
  );

  return (
    <section data-testid="savings" aria-label={t.savings.title} className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-[18px] bg-cell">
        <div className="p-4">
          <h4 className="flex items-center gap-2.5 text-subhead font-semibold text-label-2">
            <Tile icon="tag" color="#34c759" size={24} />
            {t.savings.title}
          </h4>
          {best ? (
            <>
              <p data-testid="savings-big" className="mt-3 text-title-2 text-balance">
                {r.staleDays > 0
                  ? t.savings.headlineToday(best.chain, fmt(best.saving))
                  : t.savings.headline(best.chain, fmt(best.saving))}
              </p>
              <p data-testid="savings-coverage" className="mt-1 text-footnote text-label-2">
                {t.savings.coverage(
                  best.lines - best.webLines,
                  receipt.lines.filter((l) => l.lineTotal > 0).length,
                  best.webLines,
                )}
              </p>
              {r.staleDays > 0 && (
                <p data-testid="savings-stale" className="mt-1 text-footnote text-label-2">
                  {t.savings.stale(r.dataDate ?? "", r.receiptDate)}
                </p>
              )}
              {year && (
                <p data-testid="savings-yearly" className="mt-2 text-subhead font-semibold text-tint">
                  {year.basis === "own"
                    ? t.savings.yearlyOwn(fmt(year.amount), year.receipts)
                    : r.regular && r.regular.chain !== best.chain
                      ? t.savings.yearlyWeeklyAt(fmt(year.amount), r.regular.chain)
                      : t.savings.yearlyWeekly(fmt(year.amount))}
                </p>
              )}
              {onTable && (
                <p data-testid="savings-ontable" className="mt-2 text-subhead">
                  <span className="font-semibold">{t.savings.onTable(fmt(onTable.saving))}</span>{" "}
                  <span className="text-label-2">{t.savings.onTableHint(onTable.items.length)}</span>
                </p>
              )}
            </>
          ) : (
            <p data-testid="savings-empty" className="mt-2 text-subhead">
              {t.savings.empty[r.state as keyof typeof t.savings.empty]}
            </p>
          )}
        </div>
        {best &&
          (() => {
            const cheaper = best.items.filter((it) => it.paid > it.cost).sort((a, b) => b.paid - b.cost - (a.paid - a.cost));
            const rest = best.items.length - cheaper.length;
            return (
              cheaper.length > 0 && (
                <details
                  data-testid="savings-items"
                  open={itemsFold.open}
                  onToggle={itemsFold.onToggle}
                  className="group/items border-t border-sep"
                >
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-subhead text-tint hover:bg-fill [&::-webkit-details-marker]:hidden">
                    {t.savings.saveTitle(best.chain)}
                    <Icon name="chevronRight" size={16} strokeWidth={2.25} className="transition-transform group-open/items:rotate-90" />
                  </summary>
                  <ul className="border-t border-sep">
                    {cheaper.map((it) => {
                      const line = receipt.lines[it.index];
                      const similar = it.kind !== "same" && !it.exact;
                      return (
                        <li
                          key={it.index}
                          data-testid="savings-item"
                          title={t.savings.arrowTitle(fmt(it.paid), fmt(it.cost), best.chain)}
                          className="group/sv pl-4"
                        >
                          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 border-b border-sep py-2.5 pr-4 group-last/sv:border-b-0">
                            <span className="min-w-0 truncate text-subhead font-medium">{line ? itemName(line, lang) : it.rawName}</span>
                            <span data-testid="savings-arrow" className="flex items-center text-subhead whitespace-nowrap tabular-nums">
                              <span className="text-label-2">{fmt(it.paid)}</span>
                              <Icon name="arrowRight" size={14} strokeWidth={2.25} className="mx-1.5 text-tint" />
                              <span className="font-semibold text-tint">
                                {similar && <span title={t.savings.similarMark}>≈ </span>}
                                {fmt(it.cost)}
                              </span>
                            </span>
                            <span className="min-w-0 truncate text-footnote text-label-2">
                              {similar && "≈ "}
                              {it.name}
                            </span>
                            <span className="text-right text-footnote font-medium text-tint">
                              {t.savings.saveRow(fmt(it.paid - it.cost))}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {rest > 0 && <p className="px-4 pb-3 text-footnote text-label-2">{t.savings.saveDearer(rest)}</p>}
                </details>
              )
            );
          })()}
        {best && (
          <details data-testid="savings-how" className="group/how border-t border-sep text-footnote">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-subhead text-tint hover:bg-fill [&::-webkit-details-marker]:hidden">
              {t.savings.howTitle}
              <Icon name="chevronRight" size={16} strokeWidth={2.25} className="transition-transform group-open/how:rotate-90" />
            </summary>
            <ul className="px-4 pb-3">
              {best.items.map((it) => (
                <li key={it.index} className="border-t border-sep py-2 first:border-t-0">
                  <span className="block font-mono text-caption text-label-3">{it.rawName}</span>
                  <span className="block">
                    {it.kind === "same"
                      ? t.savings.howSame(it.name)
                      : it.kind === "equivalent"
                        ? t.savings.howEquivalent(it.name)
                        : t.savings.howWeb(it.name)}
                    {it.kind === "web" && it.url && (
                      <>
                        {" · "}
                        <a href={it.url} target="_blank" rel="noreferrer" className="text-tint underline">
                          {new URL(it.url).hostname.replace(/^www\./, "")}
                        </a>
                        {it.fetchedAt && ` · ${t.savings.webDate(it.fetchedAt.slice(0, 10))}`}
                      </>
                    )}
                  </span>
                  <span className="block text-label-2 tabular-nums">{t.savings.howCost(fmt(it.paid), fmt(it.cost))}</span>
                </li>
              ))}
            </ul>
            {best.webLines > 0 && <p className="px-4 pb-3 text-label-2">{t.savings.webNote}</p>}
            <div data-testid="savings-source" className="flex flex-col gap-1 px-4 pb-3 text-label-2">
              {dates}
            </div>
          </details>
        )}
      </div>
      <div className="flex flex-col gap-1 px-4 text-footnote text-label-2">
        {r.thinChain && r.state !== "foreignCurrency" && <p>{t.savings.thin(r.thinChain)}</p>}
        {!best && dates}
      </div>
    </section>
  );
}
