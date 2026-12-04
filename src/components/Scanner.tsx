"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ItemList from "./ItemList";
import { useMoney } from "./useMoney";
import { useT } from "./useT";
import { categoryText, fmtDate, groupText, itemName, type Dict } from "@/lib/i18n";
import { categoriesIn, getCategory, groups } from "@/lib/categories";
import { allItems, toHuf } from "@/lib/spending";
import { addReceipt, useReceipts } from "@/lib/store";
import { addDraftLine, removeDraftLine, setDraftCategory } from "@/lib/draft";
import type { ParsedReceipt } from "@/lib/receipt";

export default function Scanner() {
  const autoSample = useSearchParams().get("sample") === "1";
  const [loading, setLoading] = useState(false);
  // A known error code from /api/receipt (shown translated), plus any detail.
  const [error, setError] = useState<{ code: string; detail?: string } | null>(
    null,
  );
  // The scanned receipt, edited by the user until they add or reject it.
  // Nothing is saved before "Add receipt".
  const [result, setResult] = useState<ParsedReceipt | null>(null);
  const [source, setSource] = useState<{ file: File | null; sample: boolean }>({
    file: null,
    sample: false,
  });
  const [status, setStatus] = useState<"review" | "accepted" | "rejected">("review");
  const [dbSaved, setDbSaved] = useState(true);
  const [savedId, setSavedId] = useState<string | null>(null);
  const receipts = useReceipts();
  const [preview, setPreview] = useState<string | null>(null);
  const started = useRef(false);
  const { fmt, rates } = useMoney();
  const { t, lang } = useT();

  async function send(
    body: FormData,
    previewUrl: string | null,
    from: { file: File | null; sample: boolean },
  ) {
    setLoading(true);
    setError(null);
    setResult(null);
    setSavedId(null);
    setStatus("review");
    setSource(from);
    setPreview(previewUrl);
    try {
      const res = await fetch("/api/receipt", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) {
        setError({ code: json.code ?? "generic", detail: json.detail ?? json.error });
        return;
      }
      setResult(json);
    } catch (e) {
      setError({ code: "generic", detail: e instanceof Error ? e.message : String(e) });
    } finally {
      setLoading(false);
    }
  }

  function sendSample() {
    const fd = new FormData();
    fd.set("sample", "1");
    send(fd, "/sample-receipt.png", { file: null, sample: true });
  }

  function sendFile(file: File) {
    const fd = new FormData();
    fd.set("file", file);
    send(fd, file.type.startsWith("image/") ? URL.createObjectURL(file) : null, {
      file,
      sample: false,
    });
  }

  async function accept() {
    if (!result) return;
    const saved = addReceipt(result);
    setSavedId(saved.id);
    setStatus("accepted");
    // The server copy keeps the original file for the receipt page.
    const fd = new FormData();
    fd.set("receipt", JSON.stringify(result));
    if (source.sample) fd.set("sample", "1");
    else if (source.file) fd.set("file", source.file);
    try {
      const res = await fetch("/api/receipts", { method: "POST", body: fd });
      setDbSaved(res.ok);
    } catch {
      setDbSaved(false);
    }
  }

  function reject() {
    setResult(null);
    setPreview(null);
    setStatus("rejected");
  }

  useEffect(() => {
    if (autoSample && !started.current) {
      started.current = true;
      sendSample();
    }
  });

  // Lines come from the saved copy, so category corrections show at once.
  const saved = receipts.find((r) => r.id === savedId);
  const items = saved ? allItems([saved]) : [];
  const sections = groups
    .map((g) => {
      const cats = categoriesIn(g.id)
        .map((c) => ({ c, lines: items.filter((i) => i.category === c.slug) }))
        .filter((x) => x.lines.length > 0);
      const lines = cats.flatMap((x) => x.lines);
      return { g, cats, totalHuf: lines.reduce((s, i) => s + toHuf(i, rates), 0) };
    })
    .filter((x) => x.cats.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-8 text-center hover:border-emerald-500 dark:border-stone-700 dark:bg-stone-900">
          <span className="text-4xl">📷</span>
          <span className="font-medium">{t.scan.choose}</span>
          <input
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            disabled={loading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) sendFile(f);
              e.target.value = "";
            }}
          />
        </label>
        <button
          onClick={sendSample}
          disabled={loading}
          className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-8 text-center hover:border-emerald-500 dark:border-stone-700 dark:bg-stone-900"
        >
          <span className="text-4xl">🧾</span>
          <span className="font-medium">{t.scan.sample}</span>
          <span className="text-xs text-stone-500">
            {t.scan.sampleHint}
          </span>
        </button>
      </div>

      {loading && (
        <p className="animate-pulse text-stone-600 dark:text-stone-400">
          {t.scan.reading}
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          {t.errors[error.code as keyof Dict["errors"]] ?? t.errors.generic}
          {error.code === "read_failed" || error.code === "generic"
            ? error.detail && ` (${error.detail})`
            : null}
        </p>
      )}

      {status === "rejected" && !loading && (
        <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-700 dark:bg-stone-800 dark:text-stone-300">
          {t.scan.rejected}
        </p>
      )}

      {(result || (loading && preview)) && (
        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt={t.scan.receiptAlt}
              className="w-full rounded-lg border border-stone-200 dark:border-stone-800"
            />
          )}

          {result && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-semibold">{result.store}</h2>
                  <span className="text-sm text-stone-500">{fmtDate(result.date, lang)}</span>
                </div>
                <div className="mt-2 text-3xl font-bold">
                  {fmt(result.total, result.currency)}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span
                    className={`rounded-full px-2 py-1 ${
                      result.sumMatches
                        ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100"
                        : "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
                    }`}
                  >
                    {result.sumMatches
                      ? t.scan.sumOk(result.lines.length)
                      : t.scan.sumOff(fmt(result.linesSum, result.currency))}
                  </span>
                  <span className="rounded-full bg-stone-100 px-2 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {result.source === "gemini"
                      ? t.scan.live(result.model ?? "Gemini")
                      : t.scan.mock}
                  </span>
                </div>
              </div>

              {status === "review" ? (
                <ReviewEditor
                  receipt={result}
                  onChange={setResult}
                  onAccept={accept}
                  onReject={reject}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                    <span>{dbSaved ? t.scan.accepted : t.scan.acceptedNoDb}</span>
                    {savedId && (
                      <Link
                        href={`/receipts/${encodeURIComponent(savedId)}`}
                        className="font-medium underline"
                      >
                        {t.scan.openReceipt}
                      </Link>
                    )}
                  </div>
                  {sections.map(({ g, cats, totalHuf }) => (
                    <div key={g.id} className="flex flex-col gap-3">
                      <div className="flex items-baseline justify-between px-1">
                        <h2 className="text-lg font-semibold">
                          {g.emoji} {groupText(g, lang).name}
                        </h2>
                        <span className="font-semibold">{fmt(totalHuf)}</span>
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
                            <ItemList items={lines} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </>
              )}
              {status === "accepted" && (
                <Link
                  href="/"
                  className="self-start rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  {t.scan.seeOverview}
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const selectClass =
  "rounded-md border border-stone-200 bg-transparent px-2 py-1 text-sm dark:border-stone-700 dark:bg-stone-900";

function CategorySelect({
  value,
  onChange,
  label,
  disabled,
}: {
  value: string;
  onChange: (slug: string) => void;
  label: string;
  disabled?: boolean;
}) {
  const { lang } = useT();
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      disabled={disabled}
      className={selectClass}
    >
      {groups.map((g) => (
        <optgroup key={g.id} label={groupText(g, lang).name}>
          {categoriesIn(g.id).map((o) => (
            <option key={o.slug} value={o.slug}>
              {o.emoji} {categoryText(o, lang).name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

// The review step: every line can be recategorised or removed, items can be
// added by hand, and then the whole receipt is added or rejected.
function ReviewEditor({
  receipt,
  onChange,
  onAccept,
  onReject,
}: {
  receipt: ParsedReceipt;
  onChange: (r: ParsedReceipt) => void;
  onAccept: () => void;
  onReject: () => void;
}) {
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [category, setCategory] = useState("groceries");
  const priceNum = Number(price.replace(",", "."));
  const qtyNum = Number(qty.replace(",", "."));
  const canAdd = name.trim() !== "" && priceNum > 0 && qtyNum > 0;

  function add() {
    if (!canAdd) return;
    onChange(
      addDraftLine(receipt, {
        name: name.trim(),
        price: priceNum,
        quantity: qtyNum,
        category,
      }),
    );
    setName("");
    setPrice("");
    setQty("1");
  }

  const input =
    "rounded-md border border-stone-200 bg-transparent px-2 py-1 text-sm dark:border-stone-700";

  return (
    <div className="flex flex-col gap-4 rounded-2xl border-2 border-emerald-500 bg-white p-5 dark:bg-stone-900">
      <div>
        <h2 className="text-lg font-semibold">{t.scan.reviewTitle}</h2>
        <p className="text-sm text-stone-500">{t.scan.reviewText}</p>
      </div>

      <div>
        <h3 className="font-semibold">✏️ {t.scan.editTitle}</h3>
        <p className="mt-1 text-sm text-stone-500">{t.scan.editText}</p>
        {receipt.lines.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">{t.scan.noLines}</p>
        ) : (
          <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
            {receipt.lines.map((l, i) => (
              <li
                key={`${i}-${l.rawName}`}
                className="flex flex-wrap items-center gap-2 py-2 text-sm"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    {getCategory(l.category)?.emoji} {itemName(l, lang)}
                    {l.manual && (
                      <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-900 dark:bg-sky-900/40 dark:text-sky-100">
                        {t.scan.manual}
                      </span>
                    )}
                  </span>
                  {!l.manual && (
                    <span className="block truncate font-mono text-xs text-stone-500">
                      {l.rawName}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  {fmt(l.lineTotal, receipt.currency)}
                </span>
                <CategorySelect
                  value={l.category}
                  onChange={(slug) => onChange(setDraftCategory(receipt, i, slug))}
                  label={t.item.categoryOf(itemName(l, lang))}
                  disabled={l.extraWarranty?.source === "receipt"}
                />
                <button
                  onClick={() => onChange(removeDraftLine(receipt, i))}
                  aria-label={t.scan.removeLabel(itemName(l, lang))}
                  title={t.scan.remove}
                  className="rounded-md px-2 py-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                >
                  🗑️
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="flex flex-col gap-2 rounded-xl bg-stone-50 p-3 dark:bg-stone-950"
      >
        <h3 className="text-sm font-semibold">➕ {t.scan.addTitle}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.scan.itemName}
            aria-label={t.scan.itemName}
            className={`${input} min-w-40 flex-1`}
          />
          <input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={`${t.scan.price} (${receipt.currency})`}
            aria-label={t.scan.price}
            inputMode="decimal"
            className={`${input} w-32`}
          />
          <input
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-label={t.scan.qty}
            inputMode="decimal"
            className={`${input} w-16`}
          />
          <CategorySelect
            value={category}
            onChange={setCategory}
            label={t.scan.addTitle}
          />
          <button
            type="submit"
            disabled={!canAdd}
            className="rounded-full bg-stone-800 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40 dark:bg-stone-200 dark:text-stone-900"
          >
            {t.scan.add}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={onAccept}
          disabled={receipt.lines.length === 0}
          className="rounded-full bg-emerald-600 px-6 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
        >
          {t.scan.accept}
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
