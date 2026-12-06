"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { PAGE_SPECS, inSlot } from "@/lib/pagination";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { categoryText, fmtDate, itemName, type Dict } from "@/lib/i18n";
import { fmtOn } from "@/lib/format";
import { getCategory, groupOfKind } from "@/lib/categories";
import { addReceipt, setReceiptMatches, setReceiptSavings, postReceipt, useReceipts } from "@/lib/store";
import { removeDraftLine, setDraftCategory, setDraftDate, setDraftKind, setDraftMatch } from "@/lib/draft";
import { matchSig, repeatOfEarlier } from "@/lib/match/pick";
import { useAutoOpen } from "./Collapsible";
import { KindControl, useLineKind } from "./TwinCard";
import CategorySelect from "./CategorySelect";
import { oddLines, receiptId, todayBudapest, type ParsedReceipt } from "@/lib/receipt";
import MatchLine from "./MatchLine";
import Icon, { CategoryTile, Tile } from "./Icon";
import CountUp from "./CountUp";
import GmailImport from "./GmailImport";
import SavingsReport, { type SavingsStatus } from "./SavingsReport";
import { fetchSavings, fetchWebPrices, savingsFresh } from "@/lib/savings/client";
import { DEMO_SAMPLE_ID, getSample, sampleResult, samples, stageResult } from "@/lib/samples";
import { preloadBarcodeReader, recogniseStage } from "@/lib/stageReceipt";

const DEMO_SAMPLE = "demo"; // ?sample=demo
import { MAX_UPLOAD_BYTES, readJson, shrinkImage } from "@/lib/upload";

// Most files read in one batch, so a huge selection can't flood the AI quota
// or the page.
const MAX_BATCH = 10;
// Most files that can be the parts of one receipt.
const MAX_PARTS = 6;

// One receipt in the batch, from upload to added. Rejected ones are dropped.
type Entry = {
  key: string;
  file: File | null;
  extra?: File[]; // more files of the same receipt (src/app/api/receipt)
  sample: string | null; // sample id (src/lib/samples.ts)
  preview: string | null;
  status: "reading" | "error" | "review" | "accepted";
  result?: ParsedReceipt;
  error?: { code: string; detail?: string };
  savedId?: string;
  dbSaved?: boolean;
  replaced?: boolean; // it replaced a copy saved before (idea #14)
  // Árfigyelő lookup (PRD F3), started once the receipt is read.
  matching?: "running" | "done" | "no_data" | "failed";
  savings?: SavingsStatus; // state of the F5 savings check
};

let nextKey = 0;

export default function Scanner() {
  // ?sample=1 adds the Tesco receipt (the tests expect it); ?sample=demo the
  // big demo receipt, a bookmark for the presenter.
  const sampleParam = useSearchParams().get("sample");
  // Nothing is saved before "Add receipt" on that receipt.
  const [entries, setEntries] = useState<Entry[]>([]);
  const showQueue = useRef(false); // scroll to the queue once new receipts are in
  const [tooMany, setTooMany] = useState<[number, number] | null>(null);
  const [rejected, setRejected] = useState<"rejected" | "skipped" | null>(null);
  const [picking, setPicking] = useState(false);
  const [gmail, setGmail] = useState(false);
  const started = useRef(false);
  const asked = useRef(new Set<string>()); // savings requests already sent
  // Receipts are read one after another, to stay inside the AI rate limit.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const { t } = useT();
  const savedReceipts = useReceipts();

  const patch = (key: string, p: Partial<Entry>) =>
    setEntries((es) => es.map((e) => (e.key === key ? { ...e, ...p } : e)));

  // Samples skip Gemini: their stored answer goes straight to review.
  function addSamples(ids: string[]) {
    const picked = ids.map(getSample).filter((x) => x != null);
    const added = picked.map((x) => ({
      key: String(nextKey++),
      file: null,
      sample: x.id,
      preview: x.image,
      status: "review" as const,
      result: sampleResult(x),
      matching: "running" as const,
    }));
    setEntries((es) => [...es, ...added]);
    showQueue.current = true;
    // Samples skip the reader, not the Árfigyelő lookup.
    for (const e of added) void lookUp(e.key, e.result);
    setRejected(null);
    setPicking(false);
  }

  // One receipt from one file, or from several files that are its parts.
  function enqueue(file: File, extra: File[] = []) {
    const key = String(nextKey++);
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setEntries((es) => [
      ...es,
      { key, file, extra: extra.length ? extra : undefined, sample: null, preview, status: "reading" },
    ]);
    showQueue.current = true;
    setRejected(null);
    queue.current = queue.current.then(async () => {
      try {
        // The stage receipt (src/lib/stageReceipt.ts): its stored reading goes
        // straight to review like a sample, without asking the server. It shows
        // the "reading" step for at least a second.
        const t0 = Date.now();
        const stage = extra.length === 0 && (await recogniseStage(file));
        // Phone photos can exceed Vercel's 4.5 MB request limit: shrink first.
        // The smaller copy is also what gets saved with the receipt.
        const upload = await shrinkImage(file);
        if (upload !== file) patch(key, { file: upload });
        if (stage) {
          const wait = 1000 + Math.random() * 500 - (Date.now() - t0);
          if (wait > 0) await new Promise((r) => setTimeout(r, wait));
          const read = stageResult();
          patch(key, { status: "review", result: read, matching: "running" });
          void lookUp(key, read);
          return;
        }
        const others = await Promise.all(extra.map(shrinkImage));
        if ([upload, ...others].reduce((n, f) => n + f.size, 0) > MAX_UPLOAD_BYTES) {
          patch(key, { status: "error", error: { code: "too_large" } });
          return;
        }
        const body = new FormData();
        for (const f of [upload, ...others]) body.append("file", f);
        const res = await fetch("/api/receipt", { method: "POST", body });
        const json = await readJson(res);
        if (!res.ok) {
          patch(key, {
            status: "error",
            error: { code: json.code ?? "generic", detail: json.detail ?? json.error },
          });
        } else {
          const read = json as unknown as ParsedReceipt;
          patch(key, { status: "review", result: read, matching: "running" });
          void lookUp(key, read);
        }
      } catch (e) {
        patch(key, {
          status: "error",
          error: { code: "generic", detail: e instanceof Error ? e.message : String(e) },
        });
      }
    });
  }

  // Adds the Árfigyelő matches to the lines, keeping any edits the user made
  // while the lookup ran (lines are paired by their printed text).
  async function lookUp(key: string, read: ParsedReceipt) {
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(read),
      });
      const json = await res.json();
      if (!res.ok) {
        patch(key, { matching: json.code === "no_data" ? "no_data" : "failed" });
        return;
      }
      const matched = json as ParsedReceipt;
      setEntries((es) =>
        es.map((e) => {
          if (e.key !== key || !e.result) return e;
          const pool = [...matched.lines];
          const lines = e.result.lines.map((l) => {
            const k = pool.findIndex((m) => m.rawName === l.rawName);
            if (k < 0) return l;
            const [m] = pool.splice(k, 1);
            return { ...l, match: m.match ?? null };
          });
          return { ...e, matching: "done", result: { ...e.result, lines, match: matched.match } };
        }),
      );
    } catch {
      patch(key, { matching: "failed" });
    }
  }

  function sendFiles(files: File[]) {
    setTooMany(files.length > MAX_BATCH ? [files.length, MAX_BATCH] : null);
    for (const file of files.slice(0, MAX_BATCH)) enqueue(file);
  }

  // The several-files tile: all picked files are the parts of one receipt.
  function sendParts(files: File[]) {
    setTooMany(null);
    if (files.length > MAX_PARTS) setTooMany([files.length, MAX_PARTS]);
    const parts = files.slice(0, MAX_PARTS);
    if (parts.length > 0) enqueue(parts[0], parts.slice(1));
  }

  async function accept(e: Entry) {
    if (!e.result) return;
    const replaced = savedReceipts.some((r) => r.id === receiptId(e.result!));
    const saved = addReceipt(e.result);
    patch(e.key, { status: "accepted", savedId: saved.id, dbSaved: true, replaced });
    // Back to the top on every screen size: the review was long, and the
    // next receipt to check (or the one just added) starts up there.
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
    // The server copy keeps the original file for the receipt page; a failed
    // save is retried (src/lib/sync.ts).
    const form = () => {
      const fd = new FormData();
      // The merged copy: a rescan keeps what the user set on the old one.
      const { fileType: _f, ...body } = saved;
      void _f;
      fd.set("receipt", JSON.stringify(body));
      if (e.sample) fd.set("sample", e.sample);
      else if (e.file) fd.set("file", e.file);
      return fd;
    };
    patch(e.key, { dbSaved: await postReceipt(saved.id, form) });
  }

  // Rejecting (or dismissing a failed read) drops the receipt from the list.
  function drop(e: Entry, why: "rejected" | "skipped" = "rejected") {
    if (e.preview?.startsWith("blob:")) URL.revokeObjectURL(e.preview);
    setEntries((es) => es.filter((x) => x.key !== e.key));
    if (e.status === "review") setRejected(why);
  }

  // Idea #14: is this receipt (same store, date and total) already saved, or
  // also earlier in this upload? Saving it would replace the other copy.
  function duplicateOf(e: Entry): Duplicate | undefined {
    if (!e.result) return undefined;
    const id = receiptId(e.result);
    const saved = savedReceipts.find((r) => r.id === id);
    if (saved) return { savedAt: saved.savedAt };
    const first = entries.find(
      (x) => x.status === "review" && x.result && receiptId(x.result) === id,
    );
    return first && first.key !== e.key ? { savedAt: null } : undefined;
  }

  // F5: once a receipt has its matches, compare prices (and again after the
  // user removes a line, which makes the stored report stale).
  useEffect(() => {
    for (const e of entries) {
      if ((e.status !== "review" && e.status !== "accepted") || e.matching !== "done" || !e.result) continue;
      const key = e.key;
      // Web prices for lines Árfigyelő could not match, once, in parallel with
      // the first savings check; when they arrive the check runs again.
      if (!e.savings && e.result.webPrices === undefined) {
        const wsig = `web|${key}|${e.result.lines.map((l) => l.rawName).join("|")}`;
        if (!asked.current.has(wsig)) {
          asked.current.add(wsig);
          fetchWebPrices(e.result).then((res) =>
            setEntries((es) =>
              es.map((x) => (x.key === key && x.result ? { ...x, result: { ...x.result, webPrices: res?.prices ?? [] } } : x)),
            ),
          );
        }
      }
      if (e.savings || savingsFresh(e.result)) continue;
      const sig = `${key}|${e.result.lines.map((l) => l.rawName).join("|")}|${e.result.webPrices?.length ?? 0}|${matchSig(e.result.lines)}`;
      if (asked.current.has(sig)) continue;
      asked.current.add(sig);
      fetchSavings(e.result).then((res) =>
        setEntries((es) =>
          es.map((x) => {
            if (x.key !== key) return x;
            // A check with fewer web prices that answers late keeps the newer one.
            const newer = (x.result?.savings?.webCount ?? 0) > ((res && res !== "no_data" && res.savings.webCount) || 0);
            if (x.result?.savings && (newer || !res || res === "no_data")) return x;
            if (res === "no_data") return { ...x, savings: "no_data" };
            if (!res) return { ...x, savings: "failed" };
            return {
              ...x,
              savings: undefined,
              result: x.result && { ...x.result, savings: res.savings, priceCheck: res.priceCheck },
            };
          }),
        ),
      );
    }
  });

  // A receipt added before its lookup or savings check finished: copy what
  // came later onto the saved receipt, once each.
  const synced = useRef(new Set<string>());
  useEffect(() => {
    for (const e of entries) {
      if (e.status !== "accepted" || !e.savedId || !e.result) continue;
      const saved = savedReceipts.find((r) => r.id === e.savedId);
      if (!saved) continue;
      const m = `m|${e.key}`;
      if (e.matching === "done" && !synced.current.has(m) && !saved.lines.some((l) => l.match)) {
        synced.current.add(m);
        setReceiptMatches(e.savedId, e.result);
      }
      const sv = `s|${e.key}|${e.result.savings?.dataDate ?? ""}|${e.result.savings?.webCount ?? 0}`;
      const later = (e.result.savings?.webCount ?? 0) > (saved.savings?.webCount ?? 0);
      if (e.result.savings && !synced.current.has(sv) && (!saved.savings || later)) {
        synced.current.add(sv);
        setReceiptSavings(e.savedId, { savings: e.result.savings, priceCheck: e.result.priceCheck ?? null });
      }
    }
  });

  // Leaving the page clears the added receipts, so coming back starts with
  // a clean scan page (they are on the Receipts page). Receipts still being
  // checked stay.
  useEffect(
    () => () => setEntries((es) => es.filter((e) => e.status !== "accepted")),
    [],
  );

  // The stage receipt's barcode reader (src/lib/stageReceipt.ts) loads while
  // the user picks a photo.
  useEffect(() => preloadBarcodeReader(), []);

  useEffect(() => {
    if ((sampleParam === "1" || sampleParam === DEMO_SAMPLE) && !started.current) {
      started.current = true;
      addSamples([sampleParam === "1" ? "tesco" : DEMO_SAMPLE_ID]);
    }
  });

  const pending = entries.filter((e) => e.status !== "accepted");

  // On phones the queue sits at the top, above the scan buttons the user
  // just tapped: once new receipts are in, bring its heading into view.
  useEffect(() => {
    if (!showQueue.current || pending.length === 0) return;
    showQueue.current = false;
    if (!window.matchMedia("(max-width: 639px)").matches) return;
    document.getElementById("scan-queue")?.scrollIntoView({ block: "start" });
  }, [pending.length]);
  const added = entries.filter((e) => e.status === "accepted");
  const pq = usePagination(pending.length, PAGE_SPECS.scanQueue, "scan-queue");
  const pa = usePagination(added.length, PAGE_SPECS.scanAdded, "scan-added");
  const reading = entries.some((e) => e.status === "reading");

  return (
    <div className="flex flex-col gap-8">
      {/* On phones, receipts being scanned come first, above the buttons,
          so they show without scrolling. */}
      <div className={`flex flex-col gap-3 ${entries.length > 0 ? "max-sm:order-last" : ""}`}>
        <label className="pressable flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-[18px] bg-tint px-5 text-headline text-white hover:brightness-110 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tint-fill/60 dark:text-black">
          <Icon name="camera" size={22} strokeWidth={2} />
          {t.scan.chooseMany}
          <input
            type="file"
            multiple
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => {
              sendFiles(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </label>
        <p className="px-4 text-center text-footnote text-label-2">{t.scan.chooseHint(MAX_BATCH)}</p>

        <Group className="mt-2">
          <Row as="label" data-testid="scan-parts" tile={<Tile icon="photo" color="#5856d6" />} title={t.scan.parts} hint={t.scan.partsHint(MAX_PARTS)}>
            <input
              type="file"
              multiple
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={(e) => {
                sendParts(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </Row>
          <Row
            onClick={() => {
              setPicking(true);
              setGmail(false);
            }}
            expanded={picking}
            tile={<Tile icon="receipt" color="#ff9500" />}
            title={t.scan.sample}
            hint={t.scan.sampleHint}
          />
          <Row
            onClick={() => {
              setGmail(true);
              setPicking(false);
            }}
            expanded={gmail}
            tile={<Tile icon="mail" color="#ff3b30" />}
            title={t.gmail.card}
            hint={t.gmail.cardHint}
          />
        </Group>

        {picking && <SamplePicker onAdd={addSamples} onClose={() => setPicking(false)} />}
        {gmail && <GmailImport onFiles={sendFiles} onClose={() => setGmail(false)} />}
      </div>

      {tooMany != null && (
        <Notice tone="warn">{t.scan.tooMany(tooMany[0], tooMany[1])}</Notice>
      )}
      {rejected && (
        <Notice>
          {rejected === "skipped" ? t.scan.skipped : t.scan.rejected}
          {pending.length === 0 && added.length > 0 && ` ${t.scan.allChecked}`}
        </Notice>
      )}

      {pending.length > 0 && (
        <section id="scan-queue" className="flex scroll-mt-20 flex-col gap-5">
          <h2 className="px-1 text-title-2">{t.scan.pendingTitle(pending.length)}</h2>
          {pq.slice(pending).map((e, k) => (
            <ReceiptCard key={e.key} entry={e}>
              {e.status === "reading" ? (
                <ScanSteps step={0} />
              ) : e.status === "error" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-danger-soft p-4 text-subhead text-danger">
                  <span className="flex min-w-0 gap-2">
                    <Icon name="alert" size={18} className="mt-0.5" />
                    <span className="min-w-0 break-words">
                      {e.file && <b className="font-semibold">{e.file.name}: </b>}
                      {t.errors[e.error!.code as keyof Dict["errors"]] ?? t.errors.generic}
                      {e.error!.code === "read_failed" || e.error!.code === "generic"
                        ? e.error!.detail && ` (${e.error!.detail})`
                        : null}
                    </span>
                  </span>
                  <button onClick={() => drop(e)} className="pressable rounded-full px-3 py-1.5 font-semibold hover:bg-danger-soft">
                    {t.scan.dismiss}
                  </button>
                </div>
              ) : (
                <>
                {(e.matching === "running" || (e.matching === "done" && !e.result?.savings && !e.savings)) && (
                  <ScanSteps step={e.matching === "running" ? 1 : 2} />
                )}
                <ReviewEditor
                  slot={k}
                  matching={e.matching}
                  receipt={e.result!}
                  duplicate={duplicateOf(e)}
                  onChange={(r) => patch(e.key, { result: r })}
                  onAccept={() => accept(e)}
                  onReject={() => drop(e)}
                  onSkip={() => drop(e, "skipped")}
                />
                </>
              )}
            </ReceiptCard>
          ))}
          <div className="rounded-[18px] bg-cell px-5 py-3 empty:hidden">
            <Pagination p={pq} bare />
          </div>
        </section>
      )}

      {added.length > 0 && (
        <section id="scan-added" className="flex scroll-mt-20 flex-col gap-5">
          <h2 className="px-1 text-title-2">{t.scan.addedTitle(added.length)}</h2>
          {pa.slice(added).map((e) => (
            <AddedReceipt key={e.key} entry={e} />
          ))}
          <div className="rounded-[18px] bg-cell px-5 py-3 empty:hidden">
            <Pagination p={pa} bare />
          </div>
          {/* Open the receipt shown above; the overview only on wider screens
              (phones have its tab one tap away). On wider screens the overview
              is the tinted one on the left and opening the receipt a plain one
              at the far right (the owner's call). Phones keep the single plain
              button. */}
          {(() => {
            const shown = pa.slice(added)[0];
            const done = pending.length === 0 && !reading;
            if (!shown?.savedId && !done) return null;
            const btn =
              "pressable flex min-h-12 items-center justify-center rounded-full px-6 text-headline";
            return (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {shown?.savedId && (
                  <Link
                    href={`/receipts/${encodeURIComponent(shown.savedId)}`}
                    data-testid="open-added-receipt"
                    className={`${btn} bg-fill hover:bg-fill-2 sm:ml-auto`}
                  >
                    {t.scan.openReceipt}
                  </Link>
                )}
                {done && (
                  <Link
                    href="/"
                    data-testid="see-overview"
                    className={`${btn} hidden sm:order-first sm:flex sm:bg-tint sm:text-white sm:hover:brightness-110 sm:dark:text-black`}
                  >
                    {t.scan.seeOverview}
                  </Link>
                )}
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
}

// An inset grouped list, as in iOS Settings.
function Group({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`overflow-hidden rounded-[18px] bg-cell ${className}`}>{children}</div>;
}

// One row of a group: tile, title and hint, chevron. A label when it wraps a
// file input, a button otherwise. Separators are inset past the tile.
function Row({
  as = "button",
  tile,
  title,
  hint,
  onClick,
  expanded,
  children,
  ...rest
}: {
  as?: "button" | "label";
  tile: React.ReactNode;
  title: string;
  hint?: string;
  onClick?: () => void;
  expanded?: boolean;
  children?: React.ReactNode;
  "data-testid"?: string;
}) {
  const body = (
    <>
      {tile}
      <span className="flex min-w-0 flex-1 items-center gap-3 border-b border-sep py-3 pr-4 group-last/row:border-b-0">
        <span className="min-w-0 flex-1">
          <span className="block text-body">{title}</span>
          {hint && <span className="block text-footnote text-label-2">{hint}</span>}
        </span>
        <Icon name="chevronRight" size={16} strokeWidth={2.25} className="text-label-3" />
      </span>
      {children}
    </>
  );
  const cls =
    "group/row flex w-full cursor-pointer items-center gap-3.5 pl-4 text-left transition-colors hover:bg-fill active:bg-cell-press has-[:focus-visible]:bg-fill";
  return as === "label" ? (
    <label className={cls} {...rest}>
      {body}
    </label>
  ) : (
    <button type="button" onClick={onClick} aria-expanded={expanded} className={cls} {...rest}>
      {body}
    </button>
  );
}

function Notice({ tone, children }: { tone?: "warn"; children: React.ReactNode }) {
  return (
    <p
      className={`flex gap-2.5 rounded-[18px] p-4 text-subhead ${
        tone === "warn" ? "bg-warn-soft text-warn" : "bg-cell text-label-2"
      }`}
    >
      {tone === "warn" && <Icon name="alert" size={18} className="mt-0.5" />}
      <span>{children}</span>
    </p>
  );
}

// One receipt as a pass: the store, the date, the total, then a
// perforation, then whatever needs attention. The photo sits
// beside it on wider screens and behind a thumbnail on phones.
function ReceiptCard({ entry, children }: { entry: Entry; children: React.ReactNode }) {
  const { fmt } = useMoney();
  const { t, lang } = useT();
  const [photo, setPhoto] = useState(false);
  const r = entry.result;
  const names = [entry.file, ...(entry.extra ?? [])].filter((f) => f != null).map((f) => f.name).join(", ");
  return (
    // Only a photo gets the narrow left column; a PDF (no preview) uses
    // the full width. minmax(0, 1fr) lets long names shrink, not overflow.
    <div className={`grid gap-6 ${entry.preview ? "md:grid-cols-[200px_minmax(0,1fr)]" : ""}`}>
      {entry.preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.preview}
          alt={t.scan.receiptAlt}
          className="hidden w-full rounded-xl shadow-pass md:sticky md:top-6 md:block md:self-start"
        />
      )}
      <div className="flex min-w-0 flex-col gap-5">
        <div
          className="rise relative isolate overflow-hidden rounded-[22px] bg-cell shadow-pass"
        >
          <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-6">
            <div className="min-w-0">
              <h3 className="text-headline break-words">{r?.store ?? names}</h3>
              {r && <p className="mt-0.5 text-footnote text-label-2">{fmtDate(r.date, lang)}</p>}
              {/* One receipt from several files: say which ones. */}
              {r && entry.extra && (
                <p title={names} className="mt-1 truncate text-footnote text-label-2">
                  {names}
                </p>
              )}
            </div>
            {entry.preview && (
              <button
                type="button"
                onClick={() => setPhoto((p) => !p)}
                aria-expanded={photo}
                aria-label={t.scan.receiptAlt}
                className="pressable -mt-1 -mr-1 shrink-0 overflow-hidden rounded-md ring-1 ring-sep md:hidden"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={entry.preview} alt="" width={44} height={56} className="h-14 w-11 object-cover object-top" />
              </button>
            )}
          </div>
          {/* The perforation: notches cut into both edges and a dashed tear line. */}
          <div aria-hidden className="relative h-0">
            <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-ground" />
            <span className="absolute -top-2.5 -right-2.5 h-5 w-5 rounded-full bg-ground" />
            <span className="absolute inset-x-4 top-0 border-t border-dashed border-sep" />
          </div>
          <div className="px-5 pt-5 pb-5">
            {r ? (
              <>
                <CountUp
                  value={r.total}
                  format={(n) => fmt(n, r.currency)}
                  duration={700}
                  className="block text-[2.5rem] leading-none font-semibold tracking-[-0.03em]"
                />
                {/* Only what needs attention: a total that does not match, and
                    the note that a sample is a stored answer (not read by AI). */}
                {(!r.sumMatches || r.source !== "gemini") && (
                  <div className="mt-4 flex flex-wrap gap-2 text-footnote">
                    {!r.sumMatches && (
                      <span className="rounded-full bg-warn-soft px-2.5 py-1 font-medium text-warn">
                        {t.scan.sumOff(fmt(r.linesSum, r.currency), fmt(r.total, r.currency), oddLines(r).length)}
                      </span>
                    )}
                    {r.source !== "gemini" && (
                      <span className="rounded-full bg-fill px-2.5 py-1 text-label-2">{t.scan.mock}</span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div aria-hidden className="h-10 w-40 animate-pulse rounded-lg bg-fill motion-reduce:animate-none" />
            )}
          </div>
        </div>
        {photo && entry.preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.preview} alt={t.scan.receiptAlt} className="w-full rounded-xl shadow-pass md:hidden" />
        )}
        {children}
      </div>
    </div>
  );
}

// An added receipt: confirmation, link, and its items by group. Lines come
// from the saved copy, so category corrections show at once.
function AddedReceipt({ entry }: { entry: Entry }) {
  const { t } = useT();
  const receipts = useReceipts();
  const saved = receipts.find((r) => r.id === entry.savedId);

  return (
    <ReceiptCard entry={entry}>
      {entry.dbSaved === false && (
        <p className="px-1 text-footnote text-label-2">{t.scan.acceptedNoDb}</p>
      )}
      {/* The savings check comes after adding: it may still be running. */}
      {saved && (
        <SavingsReport
          receipt={saved}
          id={saved.id}
          status={
            saved.savings
              ? undefined
              : (entry.savings ??
                (entry.matching === "running" || (entry.matching === "done" && !saved.savings)
                  ? "running"
                  : undefined))
          }
        />
      )}
    </ReceiptCard>
  );
}

// The review step: every line can be recategorised or removed, then the
// whole receipt is added or rejected.
// A receipt already saved (savedAt: when) or also earlier in this upload (null).
type Duplicate = { savedAt: string | null };

function ReviewEditor({
  slot,
  matching,
  receipt,
  duplicate,
  onChange,
  onAccept,
  onReject,
  onSkip,
}: {
  slot: number;
  matching?: Entry["matching"];
  receipt: ParsedReceipt;
  duplicate?: Duplicate;
  onChange: (r: ParsedReceipt) => void;
  onAccept: () => void;
  onReject: () => void;
  onSkip: () => void;
}) {
  const { t, lang } = useT();
  const [openRow, setOpenRow] = useState<number | null>(null); // the line whose kind and category are open
  const { fmt } = useMoney();
  const anchor = `review-lines-${slot}`;
  const kindOf = useLineKind();
  const pager = usePagination(receipt.lines.length, inSlot(PAGE_SPECS.review, slot), anchor);
  const linesFold = useAutoOpen();
  const repeats = repeatOfEarlier(receipt.lines); // F4 asks once per repeated line
  const odd = new Set(receipt.sumMatches ? [] : oddLines(receipt));
  return (
    <div className="flex flex-col gap-6">
      {receipt.dateMissing && (
        <div role="alert" data-testid="date-missing" className="rounded-[18px] bg-warn-soft p-4 text-subhead">
          <label className="flex flex-wrap items-center gap-2.5">
            <Icon name="alert" size={18} className="shrink-0 text-warn" />
            <b className="flex-1 font-semibold text-warn">{t.scan.noDate}</b>
            <input
              type="date"
              max={todayBudapest()}
              onChange={(e) => e.target.value && onChange(setDraftDate(receipt, e.target.value))}
              className="rounded-lg bg-cell px-2 py-1 text-body"
            />
          </label>
        </div>
      )}
      {duplicate && (
        <div
          role="alert"
          data-testid="duplicate-warning"
          className="rounded-[18px] bg-warn-soft p-4 text-subhead"
        >
          {/* Only the warning itself: replacing or rejecting is the bar below. */}
          <p className="flex gap-2.5">
            <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-warn" />
            <b className="font-semibold text-warn">
              {duplicate.savedAt
                ? t.scan.dupSaved(fmtOn(duplicate.savedAt, lang))
                : t.scan.dupBatch}
            </b>
          </p>
        </div>
      )}

      {/* Review and edit the lines: one group that folds away on phones,
          so the savings and the two answers fit on screen. */}
      <details
        data-testid="review-lines"
        open={linesFold.open}
        onToggle={linesFold.onToggle}
        className="group/review flex flex-col"
      >
        <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-[12px] px-1 py-1 hover:bg-fill [&::-webkit-details-marker]:hidden">
          <div>
            <h3 className="text-title-2 text-balance">{t.scan.reviewTitle}</h3>
            <p className="mt-1 text-subhead text-label-2">{t.scan.reviewText}</p>
          </div>
          <Icon name="chevronRight" size={20} strokeWidth={2.25} className="mt-1.5 shrink-0 text-tint transition-transform group-open/review:rotate-90" />
        </summary>
      <div className="mt-4 flex flex-col gap-2">
        {receipt.lines.length === 0 ? (
          <p className="rounded-[18px] bg-cell p-4 text-subhead text-label-2">{t.scan.noLines}</p>
        ) : (
          <>
          <ul id={anchor} className="scroll-mt-20 overflow-hidden rounded-[18px] bg-cell">
            {pager.slice(receipt.lines).map((l, k) => {
              const i = pager.start + k; // position on the whole receipt
              const cat = getCategory(l.category);
              const kind = kindOf(l, receipt);
              return (
              <li key={`${i}-${l.rawName}`} className="group/line flex gap-3 pl-4">
                {cat && <CategoryTile slug={cat.slug} color={cat.color} size={30} className="mt-3.5" />}
                <div className="flex min-w-0 flex-1 flex-col gap-2.5 border-b border-sep py-3 pr-4 group-last/line:border-b-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
                    <span className="min-w-0 text-body font-medium break-words">{itemName(l, lang)}</span>
                    <span className={`text-body whitespace-nowrap tabular-nums ${odd.has(i) ? "font-semibold text-warn" : ""}`}>
                      {fmt(l.lineTotal, receipt.currency)}
                    </span>
                    <span title={l.rawName} className="col-span-full truncate font-mono text-caption text-label-3">
                      {l.rawName}
                    </span>
                  </div>
                  {l.match && (
                    <MatchLine
                      match={l.match}
                      line={l}
                      repeat={repeats[i]}
                      onPick={(ean) => onChange(setDraftMatch(receipt, i, ean))}
                    />
                  )}
                  {/* One category tag; tapping it opens the kind switch and the
                      category under it. Delete on the right. */}
                  <div className="flex items-start gap-2">
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      {l.extraWarranty?.source === "receipt" ? (
                        <div className="flex flex-wrap gap-2">
                          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-fill px-2.5 py-1 text-footnote text-label-2">
                            {cat && <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: cat.color }} />}
                            {cat ? categoryText(cat, lang).name : l.category}
                          </span>
                          <span data-testid="paid-warranty" className="inline-flex items-center self-start rounded-full bg-fill px-2.5 py-1 text-footnote text-label-2">
                            {t.item.paidShort} +{t.guarantee.years(l.extraWarranty.years)}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-expanded={openRow === i}
                          aria-label={`${t.item.categoryOf(itemName(l, lang))}: ${cat ? categoryText(cat, lang).name : l.category}`}
                          onClick={() => setOpenRow(openRow === i ? null : i)}
                          className="pressable inline-flex min-h-8 items-center gap-1.5 self-start rounded-full bg-fill px-2.5 py-1 text-footnote text-label hover:bg-fill-2"
                        >
                          {cat && <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: cat.color }} />}
                          {cat ? categoryText(cat, lang).name : l.category}
                          <Icon name="chevronRight" size={12} strokeWidth={2.5} className={`text-label-3 transition-transform ${openRow === i ? "rotate-90" : ""}`} />
                        </button>
                      )}
                      {openRow === i && l.extraWarranty?.source !== "receipt" && (
                        <>
                          {kind.why !== "not_product" && (
                            <KindControl
                              value={kind.kind}
                              name={itemName(l, lang)}
                              onChange={(next) => onChange(setDraftKind(receipt, i, next))}
                            />
                          )}
                          <CategorySelect
                            value={l.category}
                            group={groupOfKind(kind.kind)}
                            onChange={(slug) => onChange(setDraftCategory(receipt, i, slug))}
                            label={t.item.categoryOf(itemName(l, lang))}
                            className="w-full min-w-0 sm:max-w-sm"
                          />
                        </>
                      )}
                    </div>
                    <button
                      onClick={() => onChange(removeDraftLine(receipt, i))}
                      aria-label={t.scan.removeLabel(itemName(l, lang))}
                      title={t.scan.remove}
                      className="pressable grid h-9 w-9 shrink-0 place-items-center rounded-full text-danger hover:bg-danger-soft"
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </div>
              </li>
              );
            })}
          </ul>
          <Pagination p={pager} />
          </>
        )}
        <MatchStatus matching={matching} receipt={receipt} />
      </div>
      </details>

      {/* The two answers stay in reach while the lines scroll. */}
      <div className="material-bar sticky bottom-0 z-10 -mx-4 flex gap-3 border-t border-sep px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:rounded-[18px] sm:border sm:p-3">
        <button
          onClick={duplicate ? onSkip : onReject}
          data-testid="review-reject"
          className="pressable min-h-12 rounded-full px-5 text-headline text-danger hover:bg-danger-soft"
        >
          {t.scan.reject}
        </button>
        <button
          onClick={onAccept}
          disabled={receipt.lines.length === 0}
          className={`pressable min-h-12 flex-1 rounded-full px-6 text-headline hover:brightness-110 disabled:opacity-40 ${
            duplicate?.savedAt ? "bg-warn-fill text-black" : "bg-tint text-white dark:text-black"
          }`}
        >
          {duplicate?.savedAt ? t.scan.dupReplace : t.scan.accept}
        </button>
      </div>
    </div>
  );
}

// Progress of one receipt: read (one Gemini call), matched to Árfigyelő,
// prices checked. `step` is the one running; those before it are done.
// After 5 s the running step shows how long it has taken.
function ScanSteps({ step }: { step: number }) {
  const { t } = useT();
  // Seconds on the running step; a new step starts again from 0.
  const [tick, setTick] = useState({ step, secs: 0 });
  useEffect(() => {
    const id = setInterval(
      () => setTick((x) => (x.step === step ? { step, secs: x.secs + 1 } : { step, secs: 1 })),
      1000,
    );
    return () => clearInterval(id);
  }, [step]);
  const secs = tick.step === step ? tick.secs : 0;
  return (
    <ol data-testid="scan-steps" className="flex flex-col gap-2 px-1 text-subhead text-label-2">
      {t.scan.steps.map((label, i) => (
        <li key={label} role={i === step ? "status" : undefined} className={`flex items-center gap-2.5 ${i > step ? "text-label-3" : ""}`}>
          {i < step ? (
            <Icon name="check" size={16} strokeWidth={2.5} className="text-tint" />
          ) : i === step ? (
            <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-fill-2 border-t-tint motion-reduce:animate-none" />
          ) : (
            <span aria-hidden className="h-4 w-4 rounded-full border-2 border-fill-2" />
          )}
          <span>{label}</span>
          {i === step && secs >= 5 && <span className="tabular-nums text-label-3">{t.scan.seconds(secs)}</span>}
        </li>
      ))}
    </ol>
  );
}

// The state of the Árfigyelő lookup for a receipt under review: a footnote
// under the items, the way iOS explains a group below it.
function MatchStatus({
  matching,
  receipt,
}: {
  matching?: Entry["matching"];
  receipt: ParsedReceipt;
}) {
  const { t } = useT();
  if (!matching) return null;
  const tracked = receipt.lines.find((l) => l.match)?.match?.storeTracked;
  const text =
    matching === "running"
      ? t.match.checking
      : matching === "no_data"
        ? t.match.noData
        : matching === "failed"
          ? t.match.failed
          : [
              t.match.source(receipt.match?.dataDate ?? null),
              tracked === false ? t.match.storeNotTracked : null,
            ]
              .filter(Boolean)
              .join(" ");
  return (
    <p
      data-testid="match-status"
      role={matching === "running" ? "status" : undefined}
      className={`flex gap-2 px-4 text-footnote text-label-2 ${
        matching === "running" ? "animate-pulse motion-reduce:animate-none" : ""
      }`}
    >
      <Icon name="search" size={15} className="mt-0.5" />
      <span>{text}</span>
    </p>
  );
}

// Pick any of the sample receipts to check, or close.
function SamplePicker({
  onAdd,
  onClose,
}: {
  onAdd: (ids: string[]) => void;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const [chosen, setChosen] = useState<string[]>([]);
  const demo = getSample(DEMO_SAMPLE_ID);
  const toggle = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <section aria-label={t.scan.pickTitle} className="flex flex-col gap-3 pt-3">
      <div className="flex items-start justify-between gap-3 px-1">
        <div>
          <h2 className="text-title-2">{t.scan.pickTitle}</h2>
        </div>
        <button
          onClick={onClose}
          aria-label={t.scan.pickClose}
          title={t.scan.pickClose}
          className="pressable grid h-9 w-9 shrink-0 place-items-center rounded-full bg-fill text-label-2 hover:bg-fill-2"
        >
          <Icon name="close" size={16} strokeWidth={2.5} />
        </button>
      </div>
      {demo && (
        <button
          onClick={() => onAdd([demo.id])}
          data-testid="sample-demo"
          className="pressable flex w-full items-center gap-3.5 rounded-[18px] bg-tint p-3 pr-4 text-left text-white hover:brightness-110 dark:text-black"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={demo.image}
            alt=""
            width={44}
            height={56}
            className="h-14 w-11 shrink-0 rounded-md bg-white object-cover object-top"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-headline">{t.scan.pickDemo}</span>
            <span className="mt-0.5 block text-footnote opacity-85">{t.scan.pickDemoHint}</span>
          </span>
          <Icon name="chevronRight" size={16} strokeWidth={2.5} className="shrink-0 opacity-70" />
        </button>
      )}
      <ul className="overflow-hidden rounded-[18px] bg-cell">
        {samples.map((x) => {
          const on = chosen.includes(x.id);
          return (
            <li key={x.id} className="group/s">
              <button
                onClick={() => toggle(x.id)}
                aria-pressed={on}
                className="flex w-full items-center gap-3.5 pl-4 text-left transition-colors hover:bg-fill active:bg-cell-press"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={x.image}
                  alt=""
                  width={44}
                  height={56}
                  loading="lazy"
                  className="h-14 w-11 shrink-0 rounded-md object-cover object-top ring-1 ring-sep"
                />
                <span className="flex min-w-0 flex-1 items-center gap-3 border-b border-sep py-3 pr-4 group-last/s:border-b-0">
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-medium">
                      {x.raw.store}
                      {x.id === DEMO_SAMPLE_ID && (
                        <span className="ml-2 inline-block rounded-full bg-tint-soft px-2 py-0.5 align-middle text-xs font-semibold text-tint">
                          {t.scan.pickDemoTag}
                        </span>
                      )}
                    </span>
                    <span className="block text-footnote text-label-2 tabular-nums">
                      {fmtDate(x.raw.date, lang)} · {fmt(x.raw.total, x.raw.currency)}
                    </span>
                    <span className="mt-0.5 block text-footnote text-label-2">{x.note[lang]}</span>
                  </span>
                  <span
                    aria-hidden
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors ${
                      on ? "bg-tint text-white dark:text-black" : "ring-[1.5px] ring-label-3 ring-inset"
                    }`}
                  >
                    {on && <Icon name="check" size={15} strokeWidth={2.75} />}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => onAdd(chosen)}
          disabled={chosen.length === 0}
          className="pressable min-h-11 rounded-full bg-tint px-5 text-headline text-white disabled:opacity-40 dark:text-black"
        >
          {t.scan.pickAdd(chosen.length)}
        </button>
        <button
          onClick={() =>
            setChosen(chosen.length === samples.length ? [] : samples.map((x) => x.id))
          }
          className="min-h-11 px-3 text-headline text-tint hover:underline"
        >
          {chosen.length === samples.length ? t.scan.pickNone : t.scan.pickAll}
        </button>
      </div>
    </section>
  );
}
