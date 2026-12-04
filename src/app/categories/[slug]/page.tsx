import { Suspense } from "react";
import { notFound } from "next/navigation";
import CategoryHeader from "@/components/CategoryHeader";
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
      <CategoryHeader slug={category.slug} />
      <Suspense>
        <CategoryItems slug={category.slug} />
      </Suspense>
    </div>
  );
}
