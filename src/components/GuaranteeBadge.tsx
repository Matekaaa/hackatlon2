import { guaranteeTypes, type GuaranteeType } from "@/lib/warranty";

// Small pill naming the guarantee type, with the legal detail on hover.
export default function GuaranteeBadge({
  type,
  years,
}: {
  type?: GuaranteeType | null;
  years?: number | null;
}) {
  if (!type) return <span>Guarantee</span>;
  const t = guaranteeTypes[type];
  return (
    <span
      title={`${t.hu}: ${t.description}`}
      className={`rounded-full px-2 py-0.5 whitespace-nowrap ${
        type === "warranty"
          ? "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100"
          : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
      }`}
    >
      {t.name}
      {years ? `, ${years} yrs` : ""}
    </span>
  );
}
