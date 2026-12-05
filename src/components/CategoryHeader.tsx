"use client";

import Link from "next/link";
import { getCategory, getGroup, groupOf } from "@/lib/categories";
import { categoryText, groupText } from "@/lib/i18n";
import { useT } from "./useT";

export default function CategoryHeader({ slug }: { slug: string }) {
  const { t, lang } = useT();
  const category = getCategory(slug)!;
  const group = getGroup(groupOf(category));
  const c = categoryText(category, lang);

  return (
    <section>
      <p className="text-sm text-label-2">
        <Link href={`/library?f=${group.id}`} className="hover:underline">
          {groupText(group, lang).name}
        </Link>{" "}
        › {c.name}
      </p>
      <h1 className="text-large-title">{c.name}</h1>
      <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">
        {c.tagline}
        {category.durable &&
          (category.mandatoryWarranty
            ? t.category.mandatoryNote
            : t.category.legalNote)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {c.examples.map((e) => (
          <span
            key={e}
            className="rounded-full bg-fill px-3 py-1 text-sm"
          >
            {e}
          </span>
        ))}
      </div>
    </section>
  );
}
