"use client";

import { categoriesIn, placeCategory, type GroupId } from "@/lib/categories";
import { categoryText } from "@/lib/i18n";
import { useT } from "./useT";

// Pick a line's category. Only the categories of its group are offered:
// Consumables (and Services & fees) for used-up items, Valuables for digital
// twins. Switching the group is done with the kind control next to it.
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
      className={`min-h-9 min-w-0 rounded-[9px] border-0 bg-fill px-2.5 py-1.5 text-subhead text-label disabled:opacity-50 ${className}`}
    >
      {(group === "consumable" ? [...categoriesIn("consumable"), ...categoriesIn("service")] : categoriesIn(group)).map((o) => (
        <option key={o.slug} value={o.slug}>
          {categoryText(o, lang).name}
        </option>
      ))}
    </select>
  );
}
