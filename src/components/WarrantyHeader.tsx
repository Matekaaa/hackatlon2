"use client";

import { getCategory } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { useT } from "./useT";

export default function WarrantyHeader({ slug }: { slug: string }) {
  const { t, lang } = useT();
  const category = getCategory(slug)!;
  return (
    <section>
      <h1 className="text-large-title">
        {t.warranty.title(categoryText(category, lang).name)}
      </h1>
      <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">
        {t.warranty.intro}
      </p>
    </section>
  );
}
