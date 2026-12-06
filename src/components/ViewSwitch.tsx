"use client";

import Icon from "./Icon";
import { useT } from "./useT";
import type { ItemView } from "@/lib/store";

// Compact (knob left) or detailed (knob right). The knob carries the
// picture of the view that is on; no text, the name is for screen readers
// and the hover title.
export default function ViewSwitch({
  value,
  onChange,
  disabled,
}: {
  value: ItemView;
  onChange: (v: ItemView) => void;
  disabled?: boolean;
}) {
  const { t } = useT();
  const detailed = value === "detailed";
  const name = detailed ? t.item.detailedView : t.item.compactView;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={detailed}
      aria-label={t.item.detailedView}
      title={name}
      data-testid="view-switch"
      disabled={disabled}
      onClick={() => onChange(detailed ? "compact" : "detailed")}
      className={`relative h-8 w-[3.25rem] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50 ${
        detailed ? "bg-tint" : "bg-fill-2"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 grid h-7 w-7 place-items-center rounded-full bg-white text-label shadow-[0_3px_8px_#00000026,0_1px_1px_#00000029] transition-transform duration-200 ease-[var(--ease-out)] dark:text-black ${
          detailed ? "translate-x-5" : ""
        }`}
      >
        <Icon name={detailed ? "detailed" : "compact"} size={16} strokeWidth={2} />
      </span>
    </button>
  );
}
