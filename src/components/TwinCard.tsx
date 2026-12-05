"use client";

// F7: the digital twin of a kept item (and F6's one-tap kind fix). Shown in
// the expanded item details on every list and in the scan result.

import Link from "next/link";
import { useState } from "react";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import GuaranteeBar from "./GuaranteeBar";
import ReturnCountdown from "./ReturnCountdown";
import { fmtDate, itemName } from "@/lib/i18n";
import { chainName } from "@/lib/chains";
import { lineKind, type Kind, type KindLine, type KindResult } from "@/lib/classify";
import { FALLBACK_RATES } from "@/lib/currency";
import { getImItem, imShort } from "@/lib/imList";
import { setLinePhoto, setLineUsed, setReceiptDelivered, useCollectibleMinFt } from "@/lib/store";
import { todayIso, type Item } from "@/lib/spending";
import { MAX_UPLOAD_BYTES, shrinkImage } from "@/lib/upload";
import type { Guarantee } from "@/lib/warranty";

// The kind of a line with the user's collectible amount from Settings.
export function useLineKind() {
  const minFt = useCollectibleMinFt();
  return (l: KindLine, r: { date: string; currency: string }) =>
    lineKind(l, r, { collectibleMinFt: minFt, rates: FALLBACK_RATES });
}

// One line under the kind control: why the item is in this group.
export function useKindWhy() {
  const { t } = useT();
  const { fmt } = useMoney();
  const minFt = useCollectibleMinFt();
  return (k: KindResult, g: Guarantee | null | undefined) => {
    if (k.why === "user") return `${t.twin.kind[k.kind]}: ${t.twin.whyUser}`;
    if (k.why === "not_product") return t.twin.whyNotProduct;
    if (k.why === "vintage") return t.twin.whyVintage(k.vintage!);
    if (k.why === "age") return t.twin.whyAge(k.ageYears!);
    if (k.why === "price") return t.twin.whyPrice(fmt(minFt));
    if (k.why === "category") return t.twin.whyCategory;
    if (k.kind === "consumable") return t.twin.whyConsumable;
    if (!g || g.imEstimated) return t.twin.whyEstimated;
    const im = getImItem(g.imItem);
    return im ? t.twin.whyIm(im.n, imShort(im, "hu")) : t.twin.whyNotIm;
  };
}

// The two groups: Consumables (used up) and Valuables (digital twin). A
// drink that keeps its value is a Valuables twin too (the "collectible" kind,
// set by the rules in src/lib/classify.ts, not picked here).
const KINDS: Kind[] = ["consumable", "durable"];

// "Consumable (used up) / Valuable (digital twin)", one tap each.
export function KindControl({
  value,
  name,
  why,
  onChange,
}: {
  value: Kind;
  name: string;
  why: string;
  onChange: (k: Kind) => void;
}) {
  const { t } = useT();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div
        role="group"
        aria-label={t.twin.kindLabel(name)}
        className="inline-flex w-full max-w-sm gap-0.5 rounded-[9px] bg-fill p-0.5 text-footnote"
      >
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={(value === "consumable") === (k === "consumable")}
            onClick={() => (value === "consumable") !== (k === "consumable") && onChange(k)}
            className={`min-h-8 flex-1 rounded-[7px] px-2 py-1 transition-[background-color,box-shadow] duration-200 ${
              (value === "consumable") === (k === "consumable")
                ? "bg-cell font-semibold shadow-[0_3px_8px_#0000001f,0_3px_1px_#0000000a] dark:bg-[#636366]"
                : "text-label hover:bg-fill"
            }`}
          >
            {t.twin.kind[k]}
          </button>
        ))}
      </div>
      {why && (
        <p data-testid="kind-why" className="text-footnote text-label-2">
          {why}
        </p>
      )}
    </div>
  );
}

export default function TwinCard({
  item,
  kind,
  currentReceiptId,
  onUsed,
  onDelivered,
  extra,
}: {
  item: Item;
  kind: KindResult;
  currentReceiptId?: string;
  // On the item page these change a draft that is saved with "Save";
  // without them the change is saved at once.
  onUsed?: (used: boolean) => void;
  onDelivered?: (date: string | null) => void;
  // Paid or free extra warranty, shown small under the guarantee dates.
  extra?: React.ReactNode;
}) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const g = item.guarantee ?? null;
  const name = itemName(item, lang);
  const collectible = kind.kind === "collectible";
  const delivered = item.deliveredOn || item.receiptDeliveredOn || null;
  const [editing, setEditing] = useState(false);
  const [receiptImg, setReceiptImg] = useState(true);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const saved = item.receiptId != null && item.index != null;
  // ?thumb=1: a receipt icon for a PDF or a receipt with no saved file.
  const fileUrl = saved ? `/api/receipts/${encodeURIComponent(item.receiptId!)}/file?thumb=1` : null;
  const today = g ? todayIso() : "";
  const setDelivered = (d: string | null) =>
    onDelivered ? onDelivered(d) : setReceiptDelivered(item.receiptId!, d);
  const setUsed = (u: boolean) =>
    onUsed ? onUsed(u) : setLineUsed(item.receiptId!, item.index!, u);

  async function upload(file: File) {
    if (!saved || !item.photoUrl) return;
    setPhotoError(null);
    setBusy(true);
    try {
      const img = await shrinkImage(file);
      if (!img.type.startsWith("image/") || img.size > MAX_UPLOAD_BYTES) {
        setPhotoError(t.twin.photoFailed);
        return;
      }
      const res = await fetch(item.photoUrl, {
        method: "PUT",
        headers: { "Content-Type": img.type },
        body: img,
      });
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
    if (!saved || !item.photoUrl) return;
    await fetch(item.photoUrl, { method: "DELETE" }).catch(() => {});
    setLinePhoto(item.receiptId!, item.index!, null);
  }

  const fact = (label: string, value: React.ReactNode, key: string) => (
    <div key={key} className="flex min-w-0 justify-between gap-3">
      <dt className="shrink-0 text-label-2">{label}</dt>
      <dd className="min-w-0 text-right break-words">{value}</dd>
    </div>
  );

  const deliveryInput = (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      <input
        type="date"
        aria-label={t.twin.deliveryLabel}
        defaultValue={delivered ?? ""}
        min={item.date}
        onChange={(e) => {
          if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && item.receiptId) {
            setDelivered(e.target.value);
            setEditing(false);
          }
        }}
        className="max-w-[10rem] rounded-md bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint px-1"
      />
      {delivered && (
        <button
          type="button"
          onClick={() => {
            setDelivered(null);
            setEditing(false);
          }}
          className="underline"
        >
          {t.twin.clear}
        </button>
      )}
    </span>
  );

  const im = g && !g.imEstimated ? getImItem(g.imItem) : undefined;

  return (
    <section
      data-testid="twin-card"
      aria-label={`${t.twin.title}: ${name}`}
      className="flex min-w-0 flex-col gap-3 rounded-[10px] bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint p-3 text-xs text-label"
    >
      <dl className="flex flex-col gap-1">
        {fact(t.twin.price, fmt(item.lineTotal / (item.quantity || 1), item.currency), "p")}
        {item.store && fact(t.twin.store, chainName(item.store), "s")}
        {item.date && fact(t.twin.bought, fmtDate(item.date, lang), "b")}
        {saved &&
          (delivered && !editing
            ? fact(
                t.twin.delivered,
                <span>
                  {fmtDate(delivered, lang)}{" "}
                  <button type="button" onClick={() => setEditing(true)} className="underline">
                    {t.twin.edit}
                  </button>
                </span>,
                "d",
              )
            : editing || delivered
              ? fact(t.twin.delivered, deliveryInput, "d")
              : (
                  <div key="d" className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="self-start text-tint hover:underline"
                    >
                      {t.twin.addDelivery}
                    </button>
                  </div>
                ))}
      </dl>

      {!collectible && <ReturnCountdown deliveredOn={delivered} name={name} />}

      <div className="grid grid-cols-2 gap-3">
        {fileUrl && (
          <figure className="flex min-w-0 flex-col gap-1">
            <figcaption className="text-label-2">{t.twin.receipt}</figcaption>
            {(() => {
              const thumb = receiptImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={fileUrl}
                  alt={t.twin.receiptAlt}
                  width={160}
                  height={96}
                  onError={() => setReceiptImg(false)}
                  className="h-24 w-full rounded border border-sep object-cover object-top"
                />
              ) : (
                <span className="grid h-24 w-full place-items-center rounded border border-sep text-3xl">
                  
                </span>
              );
              return item.receiptId === currentReceiptId ? (
                thumb
              ) : (
                <Link href={`/receipts/${encodeURIComponent(item.receiptId!)}`} title={t.item.viewReceipt}>
                  {thumb}
                </Link>
              );
            })()}
          </figure>
        )}
        {saved && (
          <figure className="flex min-w-0 flex-col gap-1">
            <figcaption className="text-label-2">{t.twin.photo}</figcaption>
            {item.photo ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${item.photoUrl}?v=${encodeURIComponent(item.photo.savedAt)}`}
                  alt={t.twin.photoAlt(name)}
                  width={160}
                  height={96}
                  loading="lazy"
                  className="h-24 w-full rounded border border-sep object-cover"
                />
                <span className="flex flex-wrap gap-2">
                  <label className="cursor-pointer underline">
                    {t.twin.photoReplace}
                    <PhotoInput onFile={upload} />
                  </label>
                  <button type="button" onClick={removePhoto} className="text-danger underline">
                    {t.twin.photoRemove}
                  </button>
                </span>
              </>
            ) : (
              <label
                className={`grid h-24 w-full cursor-pointer place-items-center rounded border border-dashed border-sep px-2 text-center text-tint hover:border-emerald-500 ${busy ? "animate-pulse" : ""}`}
              >
                {t.twin.photoAdd}
                <PhotoInput onFile={upload} />
              </label>
            )}
          </figure>
        )}
      </div>
      {saved && <p className="text-label-2">{t.twin.photoWhy}</p>}
      {photoError && <p role="alert" className="text-danger">{photoError}</p>}

      {collectible ? (
        <div data-testid="twin-proof" className="flex flex-col gap-1 rounded-md bg-violet-50 p-2 dark:bg-violet-950/40">
          <b className="font-semibold">{t.twin.proofTitle}</b>
          {kind.vintage ? <span>{t.twin.proofVintage(kind.vintage)}</span> : null}
          {kind.ageYears ? <span>{t.twin.proofAge(kind.ageYears)}</span> : null}
          <span>{t.twin.proofPaid(fmt(item.lineTotal / (item.quantity || 1), item.currency))}</span>
          <span className="text-label-2">{t.twin.proofText}</span>
        </div>
      ) : g ? (
        <div data-testid="twin-guarantees" className="flex flex-col gap-1 border-t border-sep pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-label-2">{t.twin.guaranteeTitle}</h4>
          <dl className="flex flex-col gap-1">
            {g.warrantyEnds && <EndRow id="twin-warranty" label={t.twin.warrantyEnds} date={g.warrantyEnds} today={today} />}
            <EndRow id="twin-legal" label={t.twin.legalEnds} date={g.legalEnds} today={today} />
            {g.extraYears > 0 && <EndRow id="twin-extended" label={t.twin.extendedEnds} date={g.ends} today={today} />}
          </dl>
          {extra && <div className="flex flex-col gap-1 text-label-2">{extra}</div>}
          <p className="text-label-2">
            {g.imEstimated
              ? `IM: ${t.twin.imEstimated}`
              : im
                ? t.twin.imOn(im.n, imShort(im, "hu"))
                : t.twin.imNot}
            {" · "}
            {g.startFrom === "delivery" ? t.twin.fromDelivery(fmtDate(g.start, lang)) : t.twin.fromPurchase}
          </p>
          {g.used && <p className="text-amber-700 dark:text-amber-400">{t.twin.usedNote}</p>}
          <GuaranteeBar from={g.start} to={g.ends} today={today} />
        </div>
      ) : null}

      {kind.kind === "durable" && saved && (
        // A toggle button rather than a checkbox: the Warranties page uses
        // its one checkbox for "pick all" when adding to the calendar.
        <button
          type="button"
          aria-pressed={!!item.used}
          onClick={() => setUsed(!item.used)}
          className="-mx-1 self-start rounded-md px-1 py-0.5 hover:bg-fill-2"
        >
          {item.used ? t.twin.usedOn : t.twin.usedOff}
        </button>
      )}

      {saved && (
        <Link
          href={`/warranties/help?r=${encodeURIComponent(item.receiptId!)}&i=${item.index}${collectible ? "&cause=theft" : ""}`}
          className="self-start font-medium text-tint hover:underline"
        >
          {collectible ? t.twin.stolen : t.twin.claim}
        </Link>
      )}
    </section>
  );
}

// One "… ends <date>" row. Only an end date that has passed is coloured.
function EndRow({ id, label, date, today }: { id: string; label: string; date: string; today: string }) {
  const { t, lang } = useT();
  const ended = date < today;
  return (
    <div data-testid={id} className="flex min-w-0 justify-between gap-3">
      <dt className="text-label-2">{label}</dt>{" "}
      <dd className={`shrink-0 text-right ${ended ? "text-danger" : ""}`}>
        {fmtDate(date, lang)}
        {ended && ` · ${t.twin.ended}`}
      </dd>
    </div>
  );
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
