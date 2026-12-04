import { notFound } from "next/navigation";
import CategoryItems from "@/components/CategoryItems";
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

  const card =
    "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

  return (
    <div className="flex flex-col gap-8">
      <section>
        <div className="text-5xl">{category.emoji}</div>
        <h1 className="mt-3 text-3xl font-bold">{category.name}</h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
          {category.description}
        </p>
      </section>

      <CategoryItems slug={category.slug} name={category.name} />

      <section className="grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <h2 className="font-semibold">What we track</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-stone-700 dark:text-stone-300">
            {category.tracks.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div className={card}>
          <h2 className="font-semibold">Typical items</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {category.examples.map((e) => (
              <span
                key={e}
                className="rounded-full bg-stone-100 px-3 py-1 text-sm dark:bg-stone-800"
              >
                {e}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
