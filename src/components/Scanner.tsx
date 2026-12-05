"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ItemList from "./ItemList";
import Pagination from "./Pagination";
import { usePagination } from "./usePagination";
import { GROUP_PAGE_SPECS, PAGE_SPECS, inSlot } from "@/lib/pagination";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { categoryText, fmtDate, groupText, itemName, type Dict } from "@/lib/i18n";
import { fmtOn } from "@/lib/format";
import { categoriesIn, getCategory, groupOfKind, groups, type GroupId } from "@/lib/categories";
import { allItems, toHuf } from "@/lib/spending";
import { addReceipt, useReceipts } from "@/lib/store";
import { removeDraftLine, setDraftCategory, setDraftKind, setDraftMatch } from "@/lib/draft";
import { matchSig, repeatOfEarlier } from "@/lib/match/pick";
import { KindControl, useKindWhy, useLineKind } from "./TwinCard";
import CategorySelect from "./CategorySelect";
import { guaranteeFor } from "@/lib/warranty";
import { receiptId, type ParsedReceipt } from "@/lib/receipt";
import MatchLine from "./MatchLine";
import GmailImport from "./GmailImport";
import SavingsReport, { type SavingsStatus } from "./SavingsReport";
import { fetchSavings, fetchWebPrices, savingsFresh } from "@/lib/savings/client";
import { getSample, sampleResult, samples } from "@/lib/samples";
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
  const autoSample = useSearchParams().get("sample") === "1";
  // Nothing is saved before "Add receipt" on that receipt.
  const [entries, setEntries] = useState<Entry[]>([]);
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
    setRejected(null);
    queue.current = queue.current.then(async () => {
      try {
        // Phone photos can exceed Vercel's 4.5 MB request limit: shrink first.
        // The smaller copy is also what gets saved with the receipt.
        const upload = await shrinkImage(file);
        if (upload !== file) patch(key, { file: upload });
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
    // The server copy keeps the original file for the receipt page.
    const fd = new FormData();
    // The merged copy: a rescan keeps what the user set on the old one.
    fd.set("receipt", JSON.stringify(saved));
    if (e.sample) fd.set("sample", e.sample);
    else if (e.file) fd.set("file", e.file);
    try {
      const res = await fetch("/api/receipts", { method: "POST", body: fd });
      patch(e.key, { dbSaved: res.ok });
    } catch {
      patch(e.key, { dbSaved: false });
    }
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
      if (e.status !== "review" || e.matching !== "done" || !e.result) continue;
      const key = e.key;
      // Savings are fresh: look up web prices once for lines Árfigyelő could not match.
      if (!e.savings && e.result.webPrices === undefined && savingsFresh(e.result)) {
        const wsig = `web|${key}|${e.result.lines.map((l) => l.rawName).join("|")}`;
        if (!asked.current.has(wsig)) {
          asked.current.add(wsig);
          fetchWebPrices(e.result).then((res) =>
            setEntries((es) =>
              es.map((x) => (x.key === key && x.result ? { ...x, result: { ...x.result, webPrices: res?.prices ?? [] } } : x)),
            ),
          );
        }
        continue;
      }
      if (e.savings || savingsFresh(e.result)) continue;
      const sig = `${key}|${e.result.lines.map((l) => l.rawName).join("|")}|${e.result.webPrices?.length ?? 0}|${matchSig(e.result.lines)}`;
      if (asked.current.has(sig)) continue;
      asked.current.add(sig);
      fetchSavings(e.result).then((res) =>
        setEntries((es) =>
          es.map((x) => {
            if (x.key !== key) return x;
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

  useEffect(() => {
    if (autoSample && !started.current) {
      started.current = true;
      addSamples([samples[0].id]);
    }
  });

  const pending = entries.filter((e) => e.status !== "accepted");
  const added = entries.filter((e) => e.status === "accepted");
  const pq = usePagination(pending.length, PAGE_SPECS.scanQueue, "scan-queue");
  const pa = usePagination(added.length, PAGE_SPECS.scanAdded, "scan-added");
  const reading = entries.some((e) => e.status === "reading");

  return (
    <div className="flex flex-col gap-6">
      {/* On phones, receipts being scanned come first, above the buttons,
          so they show without scrolling. */}
      <div className={`flex flex-col gap-6 ${entries.length > 0 ? "max-sm:order-last" : ""}`}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-8 text-center hover:border-emerald-500 dark:border-stone-700 dark:bg-stone-900">
          <span className="text-4xl">📷</span>
          <span className="font-medium">{t.scan.chooseMany}</span>
          <span className="text-xs text-stone-500">{t.scan.chooseHint(MAX_BATCH)}</span>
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
        <label
          data-testid="scan-parts"
          className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-8 text-center hover:border-emerald-500 dark:border-stone-700 dark:bg-stone-900"
        >
          <span className="text-4xl">🗂️</span>
          <span className="font-medium">{t.scan.parts}</span>
          <span className="text-xs text-stone-500">{t.scan.partsHint(MAX_PARTS)}</span>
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
        </label>
        <button
          onClick={() => {
            setPicking(true);
            setGmail(false);
          }}
          aria-expanded={picking}
          className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-8 text-center hover:border-emerald-500 dark:border-stone-700 dark:bg-stone-900"
        >
          <span className="text-4xl">🧾</span>
          <span className="font-medium">{t.scan.sample}</span>
          <span className="text-xs text-stone-500">
            {t.scan.sampleHint}
          </span>
        </button>
        <button
          onClick={() => {
            setGmail(true);
            setPicking(false);
          }}
          aria-expanded={gmail}
          className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-8 text-center hover:border-emerald-500 dark:border-stone-700 dark:bg-stone-900"
        >
          <span className="text-4xl">📧</span>
          <span className="font-medium">{t.gmail.card}</span>
          <span className="text-xs text-stone-500">{t.gmail.cardHint}</span>
        </button>
      </div>

      {picking && <SamplePicker onAdd={addSamples} onClose={() => setPicking(false)} />}
      {gmail && (
        <GmailImport onFiles={sendFiles} onClose={() => setGmail(false)} />
      )}
      </div>

      {tooMany != null && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {t.scan.tooMany(tooMany[0], tooMany[1])}
        </p>
      )}
      {rejected && (
        <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-700 dark:bg-stone-800 dark:text-stone-300">
          {rejected === "skipped" ? t.scan.skipped : t.scan.rejected}
          {pending.length === 0 && added.length > 0 && ` ${t.scan.allChecked}`}
        </p>
      )}

      {pending.length > 0 && (
        <section id="scan-queue" className="flex scroll-mt-20 flex-col gap-4">
          <h2 className="text-lg font-semibold">{t.scan.pendingTitle(pending.length)}</h2>
          {pq.slice(pending).map((e, k) => (
            <ReceiptCard key={e.key} entry={e}>
              {e.status === "reading" ? (
                <p className="animate-pulse text-stone-600 dark:text-stone-400">
                  {t.scan.reading}
                </p>
              ) : e.status === "error" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
                  <span>
                    {e.file && <b className="font-medium">{e.file.name}: </b>}
                    {t.errors[e.error!.code as keyof Dict["errors"]] ?? t.errors.generic}
                    {e.error!.code === "read_failed" || e.error!.code === "generic"
                      ? e.error!.detail && ` (${e.error!.detail})`
                      : null}
                  </span>
                  <button onClick={() => drop(e)} className="font-medium underline">
                    {t.scan.dismiss}
                  </button>
                </div>
              ) : (
                <ReviewEditor
                  slot={k}
                  matching={e.matching}
                  savings={
                    e.savings ??
                    (e.matching === "done" && e.result && !savingsFresh(e.result) ? "running" : undefined)
                  }
                  receipt={e.result!}
                  duplicate={duplicateOf(e)}
                  onChange={(r) => patch(e.key, { result: r })}
                  onAccept={() => accept(e)}
                  onReject={() => drop(e)}
                  onSkip={() => drop(e, "skipped")}
                />
              )}
            </ReceiptCard>
          ))}
          <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3 empty:hidden dark:border-stone-800 dark:bg-stone-900">
            <Pagination p={pq} bare />
          </div>
        </section>
      )}

      {added.length > 0 && (
        <section id="scan-added" className="flex scroll-mt-20 flex-col gap-4">
          <h2 className="text-lg font-semibold">✓ {t.scan.addedTitle(added.length)}</h2>
          {pa.slice(added).map((e, k) => (
            <AddedReceipt key={e.key} entry={e} slot={k} />
          ))}
          <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3 empty:hidden dark:border-stone-800 dark:bg-stone-900">
            <Pagination p={pa} bare />
          </div>
          {pending.length === 0 && !reading && (
            <Link
              href="/"
              className="self-start rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              {t.scan.seeOverview}
            </Link>
          )}
        </section>
      )}
    </div>
  );
}

// One receipt: its photo (if any) beside a summary card and whatever follows.
function ReceiptCard({ entry, children }: { entry: Entry; children: React.ReactNode }) {
  const { fmt } = useMoney();
  const { t, lang } = useT();
  const r = entry.result;
  return (
    // Only a photo gets the narrow left column; a PDF (no preview) uses
    // the full width. minmax(0, 1fr) lets long names shrink, not overflow.
    <div
      className={`grid gap-6 ${entry.preview ? "md:grid-cols-[220px_minmax(0,1fr)]" : ""}`}
    >
      {entry.preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.preview}
          alt={t.scan.receiptAlt}
          className="mx-auto w-full max-w-xs rounded-lg border border-stone-200 md:sticky md:top-6 md:max-w-none md:self-start dark:border-stone-800"
        />
      )}
      <div className="flex min-w-0 flex-col gap-4">
        {r ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xl font-semibold">{r.store}</h3>
              <span className="text-sm text-stone-500">{fmtDate(r.date, lang)}</span>
            </div>
            <div className="mt-2 text-3xl font-bold">{fmt(r.total, r.currency)}</div>
            {/* Only what needs attention: a total that does not match, and
                the note that a sample is a stored answer (not read by AI). */}
            {(!r.sumMatches || r.source !== "gemini") && (
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {!r.sumMatches && (
                  <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                    {t.scan.sumOff(fmt(r.linesSum, r.currency))}
                  </span>
                )}
                {r.source !== "gemini" && (
                  <span className="rounded-full bg-stone-100 px-2 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {t.scan.mock}
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          entry.file && (
            <p className="truncate text-sm text-stone-500" title={[entry.file, ...(entry.extra ?? [])].map((f) => f.name).join(", ")}>
              {[entry.file, ...(entry.extra ?? [])].map((f) => f.name).join(", ")}
            </p>
          )
        )}
        {children}
      </div>
    </div>
  );
}

// An added receipt: confirmation, link, and its items by group. Lines come
// from the saved copy, so category corrections show at once.
function AddedReceipt({ entry, slot }: { entry: Entry; slot: number }) {
  const { t } = useT();
  const receipts = useReceipts();
  const saved = receipts.find((r) => r.id === entry.savedId);
  const items = saved ? allItems([saved]) : [];
  const sections = groups
    .map((g) => ({
      g,
      lines: categoriesIn(g.id).flatMap((c) => items.filter((i) => i.category === c.slug)),
    }))
    .filter((x) => x.lines.length > 0);

  return (
    <ReceiptCard entry={entry}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
        <span>
          {entry.dbSaved ? t.scan.accepted : t.scan.acceptedNoDb}
          {entry.replaced && ` ${t.scan.replaced}`}
        </span>
        {entry.savedId && (
          <Link
            href={`/receipts/${encodeURIComponent(entry.savedId)}`}
            className="font-medium underline"
          >
            {t.scan.openReceipt}
          </Link>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {sections.map(({ g, lines }) => (
          <ScanGroup
            key={g.id}
            group={g.id}
            slot={slot}
            items={lines}
            receiptId={entry.savedId}
          />
        ))}
      </div>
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
  savings,
  receipt,
  duplicate,
  onChange,
  onAccept,
  onReject,
  onSkip,
}: {
  slot: number;
  matching?: Entry["matching"];
  savings?: Entry["savings"];
  receipt: ParsedReceipt;
  duplicate?: Duplicate;
  onChange: (r: ParsedReceipt) => void;
  onAccept: () => void;
  onReject: () => void;
  onSkip: () => void;
}) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const anchor = `review-lines-${slot}`;
  const kindOf = useLineKind();
  const whyOf = useKindWhy();
  const pager = usePagination(receipt.lines.length, inSlot(PAGE_SPECS.review, slot), anchor);
  const repeats = repeatOfEarlier(receipt.lines); // F4 asks once per repeated line
  return (
    <div className="flex flex-col gap-4 rounded-2xl border-2 border-emerald-500 bg-white p-5 dark:bg-stone-900">
      <div>
        <h3 className="text-lg font-semibold">{t.scan.reviewTitle}</h3>
        <p className="text-sm text-stone-500">{t.scan.reviewText}</p>
      </div>

      {duplicate && (
        <div
          role="alert"
          data-testid="duplicate-warning"
          className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
        >
          <p>
            <b className="font-semibold">
              ⚠️{" "}
              {duplicate.savedAt
                ? t.scan.dupSaved(fmtOn(duplicate.savedAt, lang))
                : t.scan.dupBatch}
            </b>{" "}
            {duplicate.savedAt ? t.scan.dupText : t.scan.dupBatchText}
          </p>
          <div className="flex flex-wrap gap-2">
            {duplicate.savedAt && (
              <button
                onClick={onAccept}
                disabled={receipt.lines.length === 0}
                className="rounded-full bg-amber-600 px-4 py-1.5 font-medium text-white hover:bg-amber-700 disabled:opacity-40"
              >
                {t.scan.dupReplace}
              </button>
            )}
            <button
              onClick={onSkip}
              className="rounded-full border border-amber-400 px-4 py-1.5 font-medium hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900"
            >
              {t.scan.dupSkip}
            </button>
          </div>
        </div>
      )}

      <MatchStatus matching={matching} receipt={receipt} />
      <SavingsReport receipt={receipt} id={null} status={savings} />

      <div>
        <h3 className="font-semibold">✏️ {t.scan.editTitle}</h3>
        <p className="mt-1 text-sm text-stone-500">{t.scan.editText}</p>
        {receipt.lines.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">{t.scan.noLines}</p>
        ) : (
          <>
          <ul id={anchor} className="mt-3 scroll-mt-20 divide-y divide-stone-100 dark:divide-stone-800">
            {pager.slice(receipt.lines).map((l, k) => {
              const i = pager.start + k; // position on the whole receipt
              return (
              <li
                key={`${i}-${l.rawName}`}
                // Phone: name and price, then category and delete below.
                // Wider: one row with name, price, category, delete.
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_minmax(10rem,14rem)_auto]"
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words">
                    {getCategory(l.category)?.emoji} {itemName(l, lang)}
                  </span>
                  <span
                    title={l.rawName}
                    className="block truncate font-mono text-xs text-stone-500"
                  >
                    {l.rawName}
                  </span>
                  {l.match && (
                    <MatchLine
                      match={l.match}
                      line={l}
                      repeat={repeats[i]}
                      onPick={(ean) => onChange(setDraftMatch(receipt, i, ean))}
                    />
                  )}
                </span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {fmt(l.lineTotal, receipt.currency)}
                </span>
                <CategorySelect
                  value={l.category}
                  group={groupOfKind(kindOf(l, receipt).kind)}
                  onChange={(slug) => onChange(setDraftCategory(receipt, i, slug))}
                  label={t.item.categoryOf(itemName(l, lang))}
                  disabled={l.extraWarranty?.source === "receipt"}
                  className="w-full"
                />
                {(() => {
                  const k = kindOf(l, receipt);
                  if (k.why === "not_product") return null;
                  return (
                    // Its own row under the line, on phones and wider screens.
                    <div className="order-last col-span-full">
                      <KindControl
                        value={k.kind}
                        name={itemName(l, lang)}
                        why={whyOf(k, guaranteeFor(l, receipt.date, receipt.currency, undefined, receipt.deliveredOn))}
                        onChange={(kind) => onChange(setDraftKind(receipt, i, kind))}
                      />
                    </div>
                  );
                })()}
                <button
                  onClick={() => onChange(removeDraftLine(receipt, i))}
                  aria-label={t.scan.removeLabel(itemName(l, lang))}
                  title={t.scan.remove}
                  className="justify-self-end rounded-md px-2 py-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                >
                  🗑️
                </button>
              </li>
              );
            })}
          </ul>
          <Pagination p={pager} />
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={onAccept}
          disabled={receipt.lines.length === 0}
          className="rounded-full bg-emerald-600 px-6 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
        >
          {duplicate?.savedAt ? t.scan.dupReplace : t.scan.accept}
        </button>
        <button
          onClick={onReject}
          className="rounded-full border border-red-300 px-6 py-2.5 font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
        >
          {t.scan.reject}
        </button>
      </div>
    </div>
  );
}

// One group of the added receipt: its full total, the current page of its
// lines under their category headings, and the group's own pager.
function ScanGroup({
  group,
  slot,
  items,
  receiptId,
}: {
  group: GroupId;
  slot: number;
  items: ReturnType<typeof allItems>;
  receiptId?: string;
}) {
  const { fmt, rates } = useMoney();
  const { lang } = useT();
  const g = groups.find((x) => x.id === group)!;
  const anchor = `scan-${group}-${slot}`;
  const pager = usePagination(items.length, inSlot(GROUP_PAGE_SPECS[group], slot), anchor);
  const onPage = pager.slice(items);
  const cats = categoriesIn(group)
    .map((c) => ({ c, lines: onPage.filter((i) => i.category === c.slug) }))
    .filter((x) => x.lines.length > 0);

  return (
    <div id={anchor} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-lg font-semibold">
          {g.emoji} {groupText(g, lang).name}
        </h2>
        <span className="font-semibold">
          {fmt(items.reduce((s, i) => s + toHuf(i, rates), 0))}
        </span>
      </div>
      {cats.map(({ c, lines }) => (
        <div
          key={c.slug}
          className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
        >
          <h3 className="font-semibold">
            <Link href={`/categories/${c.slug}`} className="hover:underline">
              {c.emoji} {categoryText(c, lang).name}
            </Link>
          </h3>
          <div className="mt-2">
            <ItemList items={lines} currentReceiptId={receiptId} />
          </div>
        </div>
      ))}
      <div className="rounded-2xl border border-stone-200 bg-white px-5 py-3 empty:hidden dark:border-stone-800 dark:bg-stone-900">
        <Pagination p={pager} bare />
      </div>
    </div>
  );
}

// The state of the Árfigyelő lookup for a receipt under review.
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
              receipt.match?.method === "fuzzy" ? t.match.fuzzy : null,
              tracked === false ? t.match.storeNotTracked : null,
            ]
              .filter(Boolean)
              .join(" ");
  return (
    <p
      data-testid="match-status"
      className={`rounded-lg bg-stone-100 p-3 text-xs text-stone-700 dark:bg-stone-800 dark:text-stone-300 ${
        matching === "running" ? "animate-pulse" : ""
      }`}
    >
      🔎 {text}
    </p>
  );
}

// Pick any of the sample receipts to check, or close with ×.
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
  const toggle = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <section
      aria-label={t.scan.pickTitle}
      className="relative rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
    >
      <button
        onClick={onClose}
        aria-label={t.scan.pickClose}
        title={t.scan.pickClose}
        className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full text-lg text-stone-500 hover:bg-stone-100 hover:text-stone-800 dark:hover:bg-stone-800 dark:hover:text-stone-200"
      >
        ×
      </button>
      <h2 className="pr-10 text-lg font-semibold">{t.scan.pickTitle}</h2>
      <p className="mt-1 pr-10 text-sm text-stone-500">{t.scan.pickText}</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {samples.map((x) => {
          const on = chosen.includes(x.id);
          return (
            <li key={x.id}>
              <button
                onClick={() => toggle(x.id)}
                aria-pressed={on}
                className={`flex h-full w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition ${
                  on
                    ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
                    : "border-stone-200 hover:border-stone-300 dark:border-stone-700 dark:hover:border-stone-600"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={x.image}
                  alt=""
                  className="h-20 w-16 shrink-0 rounded border border-stone-200 object-cover object-top dark:border-stone-700"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-medium">{x.raw.store}</span>
                    <span
                      aria-hidden
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs ${
                        on
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-stone-300 dark:border-stone-600"
                      }`}
                    >
                      {on ? "✓" : ""}
                    </span>
                  </span>
                  <span className="block text-xs text-stone-500">
                    {fmtDate(x.raw.date, lang)} · {fmt(x.raw.total, x.raw.currency)}
                  </span>
                  <span className="mt-1 block text-xs text-stone-600 dark:text-stone-400">
                    {x.note[lang]}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          onClick={() => onAdd(chosen)}
          disabled={chosen.length === 0}
          className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
        >
          {t.scan.pickAdd(chosen.length)}
        </button>
        <button
          onClick={() =>
            setChosen(chosen.length === samples.length ? [] : samples.map((x) => x.id))
          }
          className="text-sm text-emerald-700 hover:underline dark:text-emerald-400"
        >
          {chosen.length === samples.length ? t.scan.pickNone : t.scan.pickAll}
        </button>
      </div>
    </section>
  );
}
