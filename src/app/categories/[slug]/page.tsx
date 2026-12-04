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

  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="text-5xl">{category.emoji}</div>
        <h1 className="mt-3 text-3xl font-bold">{category.name}</h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
          {category.tagline}
          {category.durable &&
            " Every item gets a 2-year legal guarantee date, with its receipt kept."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {category.examples.map((e) => (
            <span
              key={e}
              className="rounded-full bg-stone-100 px-3 py-1 text-sm dark:bg-stone-800"
            >
              {e}
            </span>
          ))}
        </div>
      </section>

      <CategoryItems slug={category.slug} name={category.name} />
    </div>
  );
}
