import { Suspense } from "react";
import { notFound } from "next/navigation";
import WarrantyHeader from "@/components/WarrantyHeader";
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
      <WarrantyHeader slug={category.slug} />
      <Suspense>
        <WarrantyItems slug={category.slug} />
      </Suspense>
    </div>
  );
}
