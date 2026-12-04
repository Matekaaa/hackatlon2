import Link from "next/link";
import { categories } from "@/lib/categories";

export default function Home() {
  const big = categories.find((c) => c.featured)!;

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col items-start gap-4 py-6">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Photograph your receipt.
        </h1>
        <p className="max-w-2xl text-lg text-stone-600 dark:text-stone-400">
          See what your shopping should have cost, and keep every warranty,
          return and insurance claim ready.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/scan"
            className="rounded-full bg-emerald-600 px-6 py-3 font-medium text-white hover:bg-emerald-700"
          >
            📷 Scan a receipt
          </Link>
          <Link
            href="/scan?sample=1"
            className="rounded-full border border-stone-300 px-6 py-3 font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
          >
            🧾 Try the sample receipt
          </Link>
        </div>
      </section>

      <Link
        href={`/categories/${big.slug}`}
        className="group rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-md transition hover:shadow-lg sm:p-8"
      >
        <div className="text-4xl">{big.emoji}</div>
        <h2 className="mt-3 text-2xl font-bold">{big.name}</h2>
        <p className="mt-1 text-emerald-50">{big.tagline}</p>
        <p className="mt-4 text-sm text-emerald-100">
          {big.examples.join(" · ")}
        </p>
        <span className="mt-4 inline-block text-sm font-medium underline-offset-4 group-hover:underline">
          Open →
        </span>
      </Link>
    </div>
  );
}
