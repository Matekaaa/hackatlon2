import Link from "next/link";
import { notFound } from "next/navigation";
import { categories, getCategory } from "@/lib/categories";

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export default async function CategoryPage({
  params,
}: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();

  return (
    <div className="flex flex-col gap-8">
      <Link href="/" className="text-sm text-stone-500 hover:text-stone-800">
        ← All categories
      </Link>

      <section>
        <div className="text-5xl">{category.emoji}</div>
        <h1 className="mt-3 text-3xl font-bold">{category.name}</h1>
        <p className="mt-2 max-w-2xl text-stone-600">{category.description}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-semibold">What we track</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-stone-700">
            {category.tracks.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-semibold">Typical items</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {category.examples.map((e) => (
              <span
                key={e}
                className="rounded-full bg-stone-100 px-3 py-1 text-sm"
              >
                {e}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
        <p className="text-stone-600">No items in {category.name} yet.</p>
        <Link
          href="/scan"
          className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Scan a receipt
        </Link>
      </section>
    </div>
  );
}
