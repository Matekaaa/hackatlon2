"use client";

import { categoriesIn, placeCategory, type GroupId } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { useT } from "./useT";

// Pick a line's category. Only the categories of its group are offered:
// Consumables for used-up items, Valuables for digital twins. Switching the
// group is done with the kind control next to it.
export default function CategorySelect({
  value,
  group,
  onChange,
  label,
  disabled,
  className = "",
}: {
  value: string;
  group: GroupId;
  onChange: (slug: string) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  const { lang } = useT();
  return (
    <select
      value={placeCategory(value, group)}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      disabled={disabled}
      className={`min-w-0 rounded-md border border-stone-200 bg-transparent px-2 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-900 ${className}`}
    >
      {categoriesIn(group).map((o) => (
        <option key={o.slug} value={o.slug}>
          {o.emoji} {categoryText(o, lang).name}
        </option>
      ))}
    </select>
  );
}
