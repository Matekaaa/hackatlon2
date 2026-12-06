"use client";

import Link from "next/link";
import { useState } from "react";
import MatchLine from "./MatchLine";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { useStars } from "./useStars";
import { usePriceDrops } from "./usePriceDrops";
import { useItemRecalls } from "./useRecalls";
import { categoryText, fmtDate, itemName } from "@/lib/i18n";
import { getCategory, groupOfKind } from "@/lib/categories";
import { chainName } from "@/lib/chains";
import { arukeresoUrl, returnWindow } from "@/lib/claim";
import { itemKey, todayIso, type Item } from "@/lib/spending";
import { setLinePhoto, togglePriceWatch, usePriceWatch } from "@/lib/store";
import { MAX_UPLOAD_BYTES, shrinkImage } from "@/lib/upload";
import { GuaranteeTag, RecallTag } from "./ItemTags";
import { guaranteeLabel, warrantyStage } from "@/lib/warranty";
import type { Kind, KindResult } from "@/lib/classify";
import GuaranteeBar from "./GuaranteeBar";
import { AddToCalendar } from "./AddToCalendar";
import { KindControl, useLineKind } from "./TwinCard";
import { ReturnChip } from "./ReturnCountdown";
import CategorySelect from "./CategorySelect";

// What can be changed on an item. On the item page each of these changes a
// draft, which is only stored when the user presses Save.
export type ItemEdits = {
  kind: (k: Kind) => void;
  category: (slug: string) => void;
  extra: (years: number) => void;
  used: (used: boolean) => void;
  delivered: (date: string | null) => void;
  match: (ean: string | null) => void;
  vintage: (year: number | null) => void;
  age: (years: number | null) => void;
};

const surface = "min-w-0 gap-3 rounded-[18px] bg-cell p-5 shadow-card text-sm text-label";
const card = `flex flex-col ${surface}`;
const cardTitle = "text-headline";
const tag = "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap";

// One item, read-only unless `editing`. Laid out as: a banner with every tag
// and alert (both columns wide), then Details and Guarantee on the left, the
// pictures and actions on the right. Phones stack them in that order.
// `compact` keeps only the banner, the price, store and date, the end dates
// and the price-watch and claim links.
export default function ItemDetails({
  item: l,
  edits,
  editing,
  compact,
  onDelete,
}: {
  item: Item;
  edits: ItemEdits;
  editing: boolean;
  compact: boolean;
  onDelete: () => void;
}) {
  const kindOf = useLineKind();
  const today = todayIso();
  const kind = kindOf(l, { date: l.date ?? today, currency: l.currency ?? "HUF" });
  const twin = kind.kind !== "consumable";
  return (
    <div
      data-testid={twin ? "twin-card" : undefined}
      className="flex min-w-0 flex-col gap-5"
    >
      <Banner item={l} kind={kind} />
      {compact ? (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          <Details item={l} kind={kind} edits={edits} editing={false} compact />
          <Guarantee item={l} kind={kind} edits={edits} editing={false} compact />
          <Actions item={l} kind={kind} editing={false} compact onDelete={onDelete} />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <Details item={l} kind={kind} edits={edits} editing={editing} />
            <Guarantee item={l} kind={kind} edits={edits} editing={editing} />
            <Proof item={l} kind={kind} edits={edits} editing={editing} />
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            <Pictures item={l} twin={twin} />
            <Actions item={l} kind={kind} editing={editing} onDelete={onDelete} />
          </div>
        </div>
      )}
    </div>
  );
}

// Every tag and alert of the item in one place: Recalled, the guarantee time
// left (amber under a month, the same rule as the "expiring soon" filter),
// and so on. Nothing shows when there is nothing to say.
function Banner({ item: l, kind }: { item: Item; kind: KindResult }) {
  const { t } = useT();
  const { fmt } = useMoney();
  const { isStarred, autoReason } = useStars();
  const watched = usePriceWatch();
  const { hits: drops } = usePriceDrops();
  const key = itemKey(l.receiptId!, l.index!);
  const { hits: recalls } = useItemRecalls(key);
  const today = todayIso();
  const starred = isStarred(l);
  const reason = starred ? autoReason(l) : null;
  const priced = l.lineTotal > 0 && (l.currency ?? "HUF") === "HUF";
  const followed = priced && (starred || watched.includes(key));
  const ends = l.guarantee?.ends ?? l.guaranteeEnds ?? null;
  const stage = kind.kind === "collectible" ? null : warrantyStage(l.date, ends, today);
  const delivered = l.deliveredOn || l.receiptDeliveredOn || null;
  const drop = drops.find((d) => d.key === key);

  const tags = [
    recalls.length > 0 && <RecallTag key="v" />,
    stage && ends && <GuaranteeTag key="g" stage={stage} ends={ends} today={today} testId="item-guarantee-tag" />,
    kind.kind !== "collectible" && delivered && returnWindow(delivered, today) && (
      <ReturnChip key="r" deliveredOn={delivered} today={today} />
    ),
    followed && (
      <span key="f" className={`${tag} bg-fill text-label`}>
        {t.priceDrops.followed}
      </span>
    ),
    reason && (
      <span key="a" title={reason === "soon" ? t.item.autoStarredSoon : t.item.autoStarred} className={`${tag} bg-fill text-label`}>
        {t.item.autoTag}
      </span>
    ),
    kind.kind === "durable" && l.used && (
      <span key="u" data-testid="twin-used-tag" className={`${tag} bg-warn-soft text-warn`}>
        {t.twin.usedTag}
      </span>
    ),
  ].filter(Boolean);

  const alerts = [
    drop && (
      <p key="d" data-testid="item-price-drop" className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold text-tint">
          {t.priceDrops.saving(fmt(drop.saving), Math.round(drop.percent * 100))}
        </span>
        <span className="text-label-2">{t.priceDrops.paidNow(fmt(drop.paidEach), fmt(drop.nowEach), drop.chain)}</span>
      </p>
    ),
  ].filter(Boolean);

  if (tags.length === 0 && alerts.length === 0) return null;
  return (
    <section data-testid="item-banner" className={`${card} !gap-2 !p-3`}>
      {tags.length > 0 && <div className="flex flex-wrap items-center gap-1.5">{tags}</div>}
      {alerts.length > 0 && (
        <div className={`flex flex-col gap-2 ${tags.length ? "border-t border-sep/70 pt-3" : ""}`}>{alerts}</div>
      )}
    </section>
  );
}

// One "label … value" row, the same in every card.
// `stack`: the label above a full-width control (the kind switch and the
// category picker while editing), so neither gets squeezed on a phone.
function Row({ label, children, id, stack }: { label: string; children: React.ReactNode; id?: string; stack?: boolean }) {
  if (stack)
    return (
      <div data-testid={id} className="flex min-w-0 flex-col gap-1.5">
        <dt className="text-label-2">{label}</dt>
        <dd className="min-w-0">{children}</dd>
      </div>
    );
  return (
    <div data-testid={id} className="flex min-w-0 items-baseline justify-between gap-3">
      <dt className="shrink-0 text-label-2">{label}</dt>{" "}
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

function Details({
  item: l,
  kind,
  edits,
  editing,
  compact,
}: {
  item: Item;
  kind: KindResult;
  edits: ItemEdits;
  editing: boolean;
  compact?: boolean;
}) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const c = getCategory(l.category);
  const twin = kind.kind !== "consumable";
  const saved = l.receiptId != null && l.index != null;
  const delivered = l.deliveredOn || l.receiptDeliveredOn || null;
  const today = todayIso();
  const rw = kind.kind !== "collectible" ? returnWindow(delivered, today) : null;
  const each = l.lineTotal / (l.quantity || 1);
  const name = itemName(l, lang);
  const { hits: recalls } = useItemRecalls(itemKey(l.receiptId!, l.index!));
  // Where the Recalled tag in the banner leads; in every view.
  const recallRow = recalls.length > 0 && (
    <Row label={t.item.recallRow}>
      <Link href="/recalls" data-testid="item-recall" className="font-medium text-danger hover:underline">
        {t.recalls.markTitle}
      </Link>
    </Row>
  );

  return (
    <section aria-label={t.item.detailsTitle} className={card}>
      <h2 className={cardTitle}>{t.item.detailsTitle}</h2>
      <dl className="flex flex-col gap-2">
        <Row label={t.twin.price}>
          {fmt(each, l.currency)}
          {l.quantity !== 1 && ` × ${l.quantity}`}
        </Row>
        {l.store && (
          <Row label={t.twin.store}>
            <span title={chainName(l.store) !== l.store ? l.store : undefined}>{chainName(l.store)}</span>
          </Row>
        )}
        {l.date && <Row label={t.twin.bought}>{fmtDate(l.date, lang)}</Row>}
        {recallRow}
        {!compact && twin && saved && (editing || delivered) && (
          <Row label={t.twin.delivered}>
            {editing ? (
              <span className="inline-flex flex-wrap items-center justify-end gap-2">
                <input
                  type="date"
                  aria-label={t.twin.deliveryLabel}
                  defaultValue={delivered ?? ""}
                  min={l.date}
                  onChange={(e) => {
                    if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) edits.delivered(e.target.value);
                  }}
                  className="max-w-[10rem] rounded-md bg-fill px-1 outline-none focus-visible:ring-2 focus-visible:ring-tint"
                />
                {delivered && (
                  <button type="button" onClick={() => edits.delivered(null)} className="text-tint hover:underline">
                    {t.twin.clear}
                  </button>
                )}
              </span>
            ) : (
              fmtDate(delivered!, lang)
            )}
          </Row>
        )}
        {!compact && rw && (
          <Row label={t.item.returnBy} id="return-window">
            <span className={rw.level === "expired" ? "text-label-2" : ""}>
              {fmtDate(rw.ends, lang)}
              {rw.level === "expired" && ` · ${t.twin.ended}`}
            </span>
          </Row>
        )}
        {!compact && kind.why !== "not_product" && (
          <Row label={t.item.kindRow} stack={editing}>
            {editing ? (
              <span className="block">
                <KindControl value={kind.kind} name={name} onChange={edits.kind} />
              </span>
            ) : (
              t.twin.kind[kind.kind]
            )}
          </Row>
        )}
        {!compact && (
          <Row label={t.item.categoryRow} stack={editing}>
            {editing ? (
              <CategorySelect
                value={l.category}
                group={groupOfKind(kind.kind)}
                onChange={edits.category}
                label={t.item.categoryOf(name)}
                disabled={l.extraWarranty?.source === "receipt"}
                className="w-full max-w-sm"
              />
            ) : (
              c && categoryText(c, lang).name
            )}
          </Row>
        )}
        {!compact && (
          <Row label={t.item.onReceipt}>
            <span className="font-mono text-xs text-label-2">{l.rawName}</span>
          </Row>
        )}
      </dl>
      {!compact && l.match && (
        <div className="border-t border-sep/70 pt-3">
          <MatchLine match={l.match} line={l} onPick={editing ? edits.match : undefined} />
        </div>
      )}
    </section>
  );
}

// End dates, extra warranty and the bar.
function Guarantee({
  item: l,
  kind,
  edits,
  editing,
  compact,
}: {
  item: Item;
  kind: KindResult;
  edits: ItemEdits;
  editing: boolean;
  compact?: boolean;
}) {
  const { t, lang } = useT();
  const c = getCategory(l.category);
  const today = todayIso();
  const g = l.guarantee ?? null;
  const twin = kind.kind !== "consumable";

  const ends = twin && g ? g.ends : l.guaranteeEnds;
  // A collectible shows the block only when it has a guarantee (never empty).
  if (kind.kind === "collectible" && !ends) return null;
  const start = twin && g ? g.start : l.date;
  const free = l.coversLine == null && l.extraWarranty?.source !== "receipt" && (l.guaranteeEnds || c?.durable);
  const freeYears = l.extraWarranty?.source === "manual" ? l.extraWarranty.years : 0;
  const used = kind.kind === "durable" && l.receiptId != null && editing;
  if (!ends && (compact || (!l.coversName && !(free && editing) && !used))) return null;

  return (
    <section data-testid={twin && g ? "twin-guarantees" : "item-guarantee"} aria-label={t.twin.guaranteeTitle} className={card}>
      <h2 className={cardTitle}>{t.twin.guaranteeTitle}</h2>
      <dl className="flex flex-col gap-2">
        {twin && g ? (
          <>
            {g.warrantyEnds === g.legalEnds ? (
              <EndRow id="twin-both" label={t.twin.bothEnd} date={g.legalEnds} from={start} today={today} />
            ) : (
              <>
                {g.warrantyEnds && <EndRow id="twin-warranty" label={t.twin.warrantyEnds} date={g.warrantyEnds} from={start} today={today} />}
                <EndRow id="twin-legal" label={t.twin.legalEnds} date={g.legalEnds} from={start} today={today} />
              </>
            )}
            {g.extraYears > 0 && <EndRow id="twin-extended" label={t.twin.extendedEnds} date={g.ends} from={start} today={today} />}
          </>
        ) : (
          l.guaranteeEnds && (
            <EndRow id="item-guarantee-end" label={t.item.ends(guaranteeLabel(l, lang))} date={l.guaranteeEnds} from={start} today={today} />
          )
        )}
        {!compact && l.coversName && (
          <Row label={t.item.paidShort}>{(lang === "hu" ? l.coversNameHu : null) || l.coversName}</Row>
        )}
        {!compact && l.extraWarranty?.source === "receipt" && (
          <Row label={t.item.paidShort}>+{t.guarantee.years(l.extraWarranty.years)}</Row>
        )}
        {!compact && free && (editing || freeYears > 0) && (
          <Row label={t.item.freeShort}>
            {editing ? (
              <select
                aria-label={t.item.freeLabel}
                value={freeYears}
                onChange={(e) => edits.extra(Number(e.target.value))}
                className="rounded-md bg-fill px-1 outline-none focus-visible:ring-2 focus-visible:ring-tint"
              >
                {[0, 1, 2, 3, 4, 5].map((y) => (
                  <option key={y} value={y}>
                    {y === 0 ? t.item.none : `+${t.guarantee.years(y)}`}
                  </option>
                ))}
              </select>
            ) : (
              `+${t.guarantee.years(freeYears)}`
            )}
          </Row>
        )}
        {used && (
          <Row label={t.twin.usedLabel}>
            {/* A toggle button rather than a checkbox: the Warranties page
                uses its one checkbox for "pick all" when adding to the calendar. */}
            <button
              type="button"
              aria-pressed={!!l.used}
              aria-label={t.twin.usedLabel}
              onClick={() => edits.used(!l.used)}
              className="rounded-md px-1 hover:bg-fill"
            >
              {l.used ? "☑" : "☐"}
            </button>
          </Row>
        )}
      </dl>
      {!compact && ends && start && <GuaranteeBar from={start} to={ends} today={today} />}
      {!compact && ends && ends >= today && (
        <div className="hidden sm:block">
          <AddToCalendar item={l} />
        </div>
      )}
    </section>
  );
}

// A collectible drink's proof card: its vintage and age, which can be set
// while editing (a drink switched to Valuables by hand often has neither on
// the receipt).
function Proof({
  item: l,
  kind,
  edits,
  editing,
  compact,
}: {
  item: Item;
  kind: KindResult;
  edits: ItemEdits;
  editing: boolean;
  compact?: boolean;
}) {
  const { t } = useT();
  const today = todayIso();
  if (kind.kind !== "collectible") return null;
  if (compact || (!editing && !kind.vintage && !kind.ageYears)) return null;
  const year = Number((l.date ?? today).slice(0, 4));
  const num = "w-20 rounded-md bg-fill px-1 text-right tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-tint";
  const read = (v: string, max: number, min: number) => {
    const n = Math.round(Number(v));
    return v.trim() === "" || !Number.isFinite(n) || n < min || n > max ? null : n;
  };
  return (
    <section data-testid="twin-proof" aria-label={t.twin.proofTitle} className={card}>
      <h2 className={cardTitle}>{t.twin.proofTitle}</h2>
      <dl className="flex flex-col gap-2">
        {editing ? (
          <>
            <Row label={t.item.vintage}>
              <input
                type="number"
                inputMode="numeric"
                min={1900}
                max={year}
                aria-label={t.item.vintage}
                defaultValue={kind.vintage ?? ""}
                onChange={(e) => edits.vintage(read(e.target.value, year, 1900))}
                className={num}
              />
            </Row>
            <Row label={t.item.aged}>
              <span className="inline-flex items-center gap-1">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  aria-label={t.item.aged}
                  defaultValue={kind.ageYears ?? ""}
                  onChange={(e) => edits.age(read(e.target.value, 99, 1))}
                  className={num}
                />
                {t.item.yearsUnit}
              </span>
            </Row>
          </>
        ) : (
          <>
            {kind.vintage ? <Row label={t.item.vintage}>{kind.vintage}</Row> : null}
            {kind.ageYears ? <Row label={t.item.aged}>{t.guarantee.years(kind.ageYears)}</Row> : null}
          </>
        )}
      </dl>
    </section>
  );
}

// One "… ends <date>" row. An end date that has passed, or comes soon (what
// under a month), is red and says so.
function EndRow({ id, label, date, from, today }: { id: string; label: string; date: string; from?: string | null; today: string }) {
  const { t, lang } = useT();
  const ended = date < today;
  const soon = !ended && warrantyStage(from, date, today) === "soon";
  return (
    <div data-testid={id} className="flex min-w-0 items-baseline justify-between gap-3">
      <dt className="text-label-2">{label}</dt>{" "}
      <dd className={`shrink-0 text-right ${ended || soon ? "text-danger" : ""}`}>
        {fmtDate(date, lang)}
        {ended && ` · ${t.twin.ended}`}
        {soon && ` · ${t.item.soonEnding}`}
      </dd>
    </div>
  );
}

// The receipt and, for a Valuable, the product photo. Photos are saved at
// once, in or out of editing.
function Pictures({ item, twin }: { item: Item; twin: boolean }) {
  const { t, lang } = useT();
  const [receiptImg, setReceiptImg] = useState(true);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const saved = item.receiptId != null && item.index != null;
  if (!saved) return null;
  const name = itemName(item, lang);
  // ?thumb=1: a receipt icon for a PDF or a receipt with no saved file.
  const fileUrl = `/api/receipts/${encodeURIComponent(item.receiptId!)}/file?thumb=1`;

  async function upload(file: File) {
    if (!item.photoUrl) return;
    setPhotoError(null);
    setBusy(true);
    try {
      const img = await shrinkImage(file);
      if (!img.type.startsWith("image/") || img.size > MAX_UPLOAD_BYTES) {
        setPhotoError(t.twin.photoFailed);
        return;
      }
      const res = await fetch(item.photoUrl, { method: "PUT", headers: { "Content-Type": img.type }, body: img });
      if (!res.ok) {
        setPhotoError(res.status === 404 ? t.twin.photoNoServer : t.twin.photoFailed);
        return;
      }
      const { savedAt } = (await res.json()) as { savedAt: string };
      setLinePhoto(item.receiptId!, item.index!, { savedAt });
    } catch {
      setPhotoError(t.twin.photoFailed);
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    if (!item.photoUrl) return;
    await fetch(item.photoUrl, { method: "DELETE" }).catch(() => {});
    setLinePhoto(item.receiptId!, item.index!, null);
  }

  const box = "h-32 w-full rounded-[10px] border border-sep object-cover";
  return (
    <section aria-label={t.twin.receipt} className={`grid grid-cols-2 ${surface}`}>
      <figure className="flex min-w-0 flex-col gap-1.5">
        <figcaption className="text-label-2">{t.twin.receipt}</figcaption>
        <Link href={`/receipts/${encodeURIComponent(item.receiptId!)}`} title={t.item.viewReceipt}>
          {receiptImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fileUrl}
              alt={t.twin.receiptAlt}
              width={160}
              height={128}
              onError={() => setReceiptImg(false)}
              className={`${box} object-top`}
            />
          ) : (
            <span className={`${box} grid place-items-center text-3xl`}></span>
          )}
        </Link>
      </figure>
      {twin && (
        <figure className="flex min-w-0 flex-col gap-1.5">
          <figcaption className="text-label-2">{t.twin.photo}</figcaption>
          {item.photo ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${item.photoUrl}?v=${encodeURIComponent(item.photo.savedAt)}`}
                alt={t.twin.photoAlt(name)}
                width={160}
                height={128}
                loading="lazy"
                className={box}
              />
              <span className="flex flex-wrap gap-3 text-xs">
                <label className="cursor-pointer font-medium text-tint hover:underline">
                  {t.twin.photoReplace}
                  <PhotoInput onFile={upload} />
                </label>
                <button type="button" onClick={removePhoto} className="font-medium text-danger hover:underline">
                  {t.twin.photoRemove}
                </button>
              </span>
            </>
          ) : (
            <label
              className={`grid h-32 w-full cursor-pointer place-items-center rounded-[10px] border border-dashed border-sep px-2 text-center font-medium text-tint hover:border-tint ${busy ? "animate-pulse" : ""}`}
            >
              {t.twin.photoAdd}
              <PhotoInput onFile={upload} />
            </label>
          )}
        </figure>
      )}
      {photoError && <p role="alert" className="col-span-2 text-danger">{photoError}</p>}
    </section>
  );
}

// Things to do with the item, one per line, all in the same link style.
// Editing: only Delete. Compact: price watch and the claim link. Detailed:
// all of them.
function Actions({
  item: l,
  kind,
  editing,
  compact,
  onDelete,
}: {
  item: Item;
  kind: KindResult;
  editing: boolean;
  compact?: boolean;
  onDelete: () => void;
}) {
  const { t, lang } = useT();
  const { isStarred } = useStars();
  const watched = usePriceWatch();
  const [confirming, setConfirming] = useState(false);
  const key = itemKey(l.receiptId!, l.index!);
  const starred = isStarred(l);
  const saved = l.receiptId != null && l.index != null;
  const collectible = kind.kind === "collectible";
  const twin = kind.kind !== "consumable";
  const delivered = l.deliveredOn || l.receiptDeliveredOn || null;
  const rw = !collectible ? returnWindow(delivered, todayIso()) : null;
  const name = itemName(l, lang);
  const link = "text-left font-medium text-tint hover:underline";

  const rows = [
    // A starred item's price is always watched: the Figyelt tag says so.
    !editing && l.lineTotal > 0 && (l.currency ?? "HUF") === "HUF" && !starred && (
        <button
          key="w"
          type="button"
          onClick={() => togglePriceWatch(key)}
          aria-pressed={watched.includes(key)}
          className={watched.includes(key) ? "text-left font-medium text-label-2 hover:underline" : link}
        >
          {watched.includes(key) ? t.priceDrops.watching : t.priceDrops.watch}
        </button>
      ),
    !editing && !compact && rw && rw.level !== "expired" && (
      <a
        key="a"
        href={arukeresoUrl(name)}
        target="_blank"
        rel="noopener noreferrer"
        title={t.returnWindow.checkPriceTitle(name)}
        data-testid="arukereso-link"
        className={link}
      >
        {t.returnWindow.checkPrice} ↗
      </a>
    ),
    !editing && twin && saved && (
      <Link
        key="c"
        href={`/warranties/help?r=${encodeURIComponent(l.receiptId!)}&i=${l.index}${collectible ? "&cause=theft" : ""}`}
        className={link}
      >
        {collectible ? t.twin.stolen : t.twin.claim}
      </Link>
    ),
    !compact &&
      (confirming ? (
        <span key="d" className="flex flex-wrap items-center gap-2">
          <span>{t.item.deleteAsk}</span>
          <button onClick={onDelete} className="pressable rounded-full bg-danger px-3 py-1 font-medium text-white hover:brightness-110">
            {t.item.deleteYes}
          </button>
          <button onClick={() => setConfirming(false)} className="pressable rounded-full bg-fill px-3 py-1 hover:bg-fill-2">
            {t.item.deleteNo}
          </button>
        </span>
      ) : (
        <button key="d" type="button" onClick={() => setConfirming(true)} className="text-left font-medium text-danger hover:underline">
          {t.item.delete}
        </button>
      )),
  ].filter(Boolean);
  if (rows.length === 0) return null;
  return <section className={`${card} items-start`}>{rows}</section>;
}

function PhotoInput({ onFile }: { onFile: (f: File) => void }) {
  return (
    <input
      type="file"
      accept="image/*"
      capture="environment"
      className="sr-only"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) onFile(f);
      }}
    />
  );
}
