import { notFound } from "next/navigation";
import WarrantyItems from "@/components/WarrantyItems";
import { categories, getCategory } from "@/lib/categories";

export function generateStaticParams() {
  return categories.filter((c) => c.durable).map((c) => ({ slug: c.slug }));
}

export default async function WarrantyPage({
  params,
}: PageProps<"/warranties/[slug]">) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();

  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="text-5xl">{category.emoji}</div>
        <h1 className="mt-3 text-3xl font-bold">
          {category.name}: warranties
        </h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
          Items in this category with a 2-year legal guarantee: running ones first,
          then the ones that have expired.
        </p>
      </section>

      <WarrantyItems slug={category.slug} name={category.name} />
    </div>
  );
}
