"use client";

import { getCategory } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { useT } from "./useT";

export default function WarrantyHeader({ slug }: { slug: string }) {
  const { t, lang } = useT();
  const category = getCategory(slug)!;
  return (
    <section>
      <div className="text-5xl">{category.emoji}</div>
      <h1 className="mt-3 text-3xl font-bold">
        {t.warranty.title(categoryText(category, lang).name)}
      </h1>
      <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
        {t.warranty.intro}
      </p>
    </section>
  );
}
