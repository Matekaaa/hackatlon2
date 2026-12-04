"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { categories } from "@/lib/categories";
import { ft } from "@/lib/format";
import { saveLastReceipt } from "@/lib/lastReceipt";
import type { ParsedReceipt } from "@/lib/receipt";

const categoryMeta = (slug: string) =>
  categories.find((c) => c.slug === slug) ?? {
    slug,
    name: "Other",
    emoji: "📦",
  };

export default function Scanner() {
  const autoSample = useSearchParams().get("sample") === "1";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ParsedReceipt | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const started = useRef(false);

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
      saveLastReceipt(json);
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

  const groups = result
    ? Object.entries(
        Object.groupBy(result.lines, (l) => l.category),
      ).sort(([a], [b]) =>
        a === "big-purchases" ? -1 : b === "big-purchases" ? 1 : 0,
      )
    : [];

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
            Groceries, a cable, headphones, a TV and a 2015 Tokaji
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
                  {ft(result.total)}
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
                      : `⚠ Lines add up to ${ft(result.linesSum)}, not the total`}
                  </span>
                  <span className="rounded-full bg-stone-100 px-2 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {result.source === "gemini"
                      ? `Read live by ${result.model}`
                      : "Mock: sample answer (no GEMINI_API_KEY set)"}
                  </span>
                </div>
              </div>

              {groups.map(([slug, lines]) => {
                const c = categoryMeta(slug);
                return (
                  <div
                    key={slug}
                    className={`rounded-2xl border p-5 ${
                      slug === "big-purchases"
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
                        : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                    }`}
                  >
                    <h3 className="font-semibold">
                      {"slug" in c && categories.some((x) => x.slug === slug) ? (
                        <Link
                          href={`/categories/${slug}`}
                          className="hover:underline"
                        >
                          {c.emoji} {c.name}
                        </Link>
                      ) : (
                        <>
                          {c.emoji} {c.name}
                        </>
                      )}
                    </h3>
                    <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-800">
                      {lines!.map((l, i) => (
                        <li
                          key={i}
                          className="flex justify-between gap-4 py-2 text-sm"
                        >
                          <div>
                            <div className="font-medium">{l.productName}</div>
                            <div className="font-mono text-xs text-stone-500">
                              {l.rawName}
                              {l.quantity !== 1 && ` × ${l.quantity}`}
                            </div>
                            {l.guaranteeEnds && (
                              <div className="text-xs text-stone-500">
                                Legal guarantee until {l.guaranteeEnds}
                              </div>
                            )}
                          </div>
                          <div className="shrink-0">{ft(l.lineTotal)}</div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
