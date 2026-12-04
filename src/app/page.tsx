import Link from "next/link";
import { categories } from "@/lib/categories";

export default function Home() {
  const featured = categories.filter((c) => c.featured);
  const rest = categories.filter((c) => !c.featured);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col items-start gap-4 py-6">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Photograph your receipt.
        </h1>
        <p className="max-w-2xl text-lg text-stone-600">
          See what your shopping should have cost, and keep every warranty,
          return and insurance claim ready.
        </p>
        <Link
          href="/scan"
          className="rounded-full bg-emerald-600 px-6 py-3 font-medium text-white hover:bg-emerald-700"
        >
          📷 Scan a receipt
        </Link>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Categories</h2>

        {featured.map((c) => (
          <Link
            key={c.slug}
            href={`/categories/${c.slug}`}
            className="group rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-md transition hover:shadow-lg sm:p-8"
          >
            <div className="text-4xl">{c.emoji}</div>
            <h3 className="mt-3 text-2xl font-bold">{c.name}</h3>
            <p className="mt-1 text-emerald-50">{c.tagline}</p>
            <p className="mt-4 text-sm text-emerald-100">
              {c.examples.join(" · ")}
            </p>
            <span className="mt-4 inline-block text-sm font-medium underline-offset-4 group-hover:underline">
              Open →
            </span>
          </Link>
        ))}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((c) => (
            <Link
              key={c.slug}
              href={`/categories/${c.slug}`}
              className="rounded-2xl border border-stone-200 bg-white p-5 transition hover:border-emerald-500 hover:shadow-sm"
            >
              <div className="text-3xl">{c.emoji}</div>
              <h3 className="mt-2 text-lg font-semibold">{c.name}</h3>
              <p className="mt-1 text-sm text-stone-600">{c.tagline}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
