import { guaranteeTypes, type GuaranteeType } from "@/lib/warranty";

const colors: Record<GuaranteeType, string> = {
  warranty: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100",
  legal: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  extended: "bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-100",
};

// Small pill naming the guarantee type, with the legal detail on hover.
export default function GuaranteeBadge({
  type,
  years,
  detail,
}: {
  type?: GuaranteeType | null;
  years?: number | null;
  detail?: string; // hover text; defaults to the type's description
}) {
  if (!type) return <span>Guarantee</span>;
  const t = guaranteeTypes[type];
  return (
    <span
      title={detail || `${t.hu}: ${t.description}`}
      className={`rounded-full px-2 py-0.5 whitespace-nowrap ${colors[type]}`}
    >
      {t.name}
      {years ? `, ${years} yrs` : ""}
    </span>
  );
}
