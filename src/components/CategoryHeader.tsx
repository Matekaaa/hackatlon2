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
      <p className="text-sm text-stone-500">
        <Link href={`/library?f=${group.id}`} className="hover:underline">
          {group.emoji} {groupText(group, lang).name}
        </Link>{" "}
        › {c.name}
      </p>
      <div className="mt-2 text-5xl">{category.emoji}</div>
      <h1 className="mt-3 text-3xl font-bold">{c.name}</h1>
      <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
        {c.tagline}
        {category.durable &&
          (category.mandatoryWarranty
            ? t.category.warrantyNote
            : t.category.guaranteeNote)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {c.examples.map((e) => (
          <span
            key={e}
            className="rounded-full bg-stone-100 px-3 py-1 text-sm dark:bg-stone-800"
          >
            {e}
          </span>
        ))}
      </div>
    </section>
  );
}
