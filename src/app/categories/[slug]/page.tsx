import Link from "next/link";
import { notFound } from "next/navigation";
import CategoryItems from "@/components/CategoryItems";
import { categories, getCategory, getGroup, groupOf } from "@/lib/categories";

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export default async function CategoryPage({
  params,
}: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();
  const group = getGroup(groupOf(category));

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-sm text-stone-500">
          <Link href={`/library?f=${group.id}`} className="hover:underline">
            {group.emoji} {group.name}
          </Link>{" "}
          › {category.name}
        </p>
        <div className="mt-2 text-5xl">{category.emoji}</div>
        <h1 className="mt-3 text-3xl font-bold">{category.name}</h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
          {category.tagline}
          {category.durable &&
            (category.mandatoryWarranty
              ? " Items from 10,000 Ft get the mandatory warranty (kötelező jótállás, 2 or 3 years), cheaper ones the 2-year legal guarantee, with the receipt kept."
              : " Every item gets a 2-year legal guarantee (kellékszavatosság) date, with its receipt kept.")}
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
