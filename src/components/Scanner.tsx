"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ItemList from "./ItemList";
import { useMoney } from "./useMoney";
import { categoriesIn, getCategory, groups } from "@/lib/categories";
import { allItems, toHuf } from "@/lib/spending";
import {
  addReceipt,
  setLineCategory,
  useBigPurchaseThreshold,
  useReceipts,
} from "@/lib/store";
import type { ParsedReceipt } from "@/lib/receipt";

export default function Scanner() {
  const autoSample = useSearchParams().get("sample") === "1";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ParsedReceipt | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const receipts = useReceipts();
  const [preview, setPreview] = useState<string | null>(null);
  const started = useRef(false);
  const threshold = useBigPurchaseThreshold();
  const { fmt, rates } = useMoney();

  async function send(body: FormData, previewUrl: string | null) {
    setLoading(true);
    setError(null);
    setResult(null);
    setPreview(previewUrl);
    try {
      const res = await fetch("/api/receipt", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setResult(json);
      setSavedId(addReceipt(json).id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function sendSample() {
    const fd = new FormData();
    fd.set("sample", "1");
    send(fd, "/sample-receipt.png");
  }

  function sendFile(file: File) {
    const fd = new FormData();
    fd.set("file", file);
    send(fd, file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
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
          <span className="font-medium">Choose a photo or PDF</span>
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
          <span className="font-medium">Use the sample receipt</span>
          <span className="text-xs text-stone-500">
            Groceries, tech, sneakers, LEGO, dog food and a 2015 Tokaji
          </span>
        </button>
      </div>

      {loading && (
        <p className="animate-pulse text-stone-600 dark:text-stone-400">
          Reading the receipt…
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}

      {(result || (loading && preview)) && (
        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="Receipt"
              className="w-full rounded-lg border border-stone-200 dark:border-stone-800"
            />
          )}

          {result && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-semibold">{result.store}</h2>
                  <span className="text-sm text-stone-500">{result.date}</span>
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
                      ? `✓ ${result.lines.length} lines add up to the total`
                      : `⚠ Lines add up to ${fmt(result.linesSum, result.currency)}, not the total`}
                  </span>
                  <span className="rounded-full bg-stone-100 px-2 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {result.source === "gemini"
                      ? `Read live by ${result.model}`
                      : "Mock: sample answer (no GEMINI_API_KEY set)"}
                  </span>
                </div>
              </div>

              {sections.map(({ g, cats, totalHuf }) => (
                <div key={g.id} className="flex flex-col gap-3">
                  <div className="flex items-baseline justify-between px-1">
                    <h2 className="text-lg font-semibold">
                      {g.emoji} {g.name}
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
                          {c.emoji} {c.name}
                        </Link>
                      </h3>
                      <div className="mt-2">
                        <ItemList items={lines} threshold={threshold} />
                      </div>
                    </div>
                  ))}
                </div>
              ))}
              {/* One place to fix Gemini's mistakes, after the result. */}
              <details className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <summary className="cursor-pointer font-semibold">
                  ✏️ Something in the wrong category? Edit categories
                </summary>
                <p className="mt-1 text-sm text-stone-500">
                  An item moves to Consumables or Valuables with its category,
                  and its guarantee date follows.
                </p>
                <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
                  {items.map((l) => (
                    <li
                      key={l.index}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                    >
                      <span>
                        {getCategory(l.category)?.emoji} {l.productName}
                      </span>
                      <select
                        value={l.category}
                        onChange={(e) =>
                          setLineCategory(saved!.id, l.index!, e.target.value)
                        }
                        aria-label={`Category of ${l.productName}`}
                        className="rounded-md border border-stone-200 bg-transparent px-2 py-1 text-sm dark:border-stone-700 dark:bg-stone-900"
                      >
                        {groups.map((g) => (
                          <optgroup key={g.id} label={g.name}>
                            {categoriesIn(g.id).map((o) => (
                              <option key={o.slug} value={o.slug}>
                                {o.emoji} {o.name}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              </details>
              <Link
                href="/"
                className="self-start rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                See your spending overview →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
