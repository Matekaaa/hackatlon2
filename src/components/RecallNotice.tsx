"use client";

import { fmtDate } from "@/lib/i18n";
import { useItemRecalls } from "./useRecalls";
import { useT } from "./useT";

// The recall details of one item, in the item page's own style: a small
// heading, label/value rows one under another, and the same two actions as on
// the Recalls page. Nothing shows when the item has no recall.
export default function RecallNotice({ itemKey }: { itemKey: string }) {
  const { hits, dismiss } = useItemRecalls(itemKey);
  const { t, lang } = useT();
  if (hits.length === 0) return null;
  return (
    <div data-testid="item-recall" className="flex flex-col gap-3 border-t border-sep pt-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-label-2">{t.recalls.itemTitle}</h4>
      {hits.map((h) => {
        const a = h.alert;
        const text = a[lang];
        const rows: [string, string, boolean?][] = [
          [t.recalls.level, text.level, true],
          [t.recalls.alertFor, `${[a.brand, a.name].filter(Boolean).join(" – ")} (${a.id}, ${fmtDate(a.date, lang)})`],
          [t.recalls.model, a.model],
          [t.recalls.barcode, a.barcode],
          [t.recalls.batch, a.batch],
          [t.recalls.risk, text.risk],
          [t.recalls.danger, text.danger],
          [t.recalls.measures, text.measures],
        ];
        return (
          <div key={a.id} className="flex flex-col gap-1">
            <dl className="flex flex-col gap-1">
              {rows
                .filter(([, v]) => v)
                .map(([label, value, strong]) => (
                  <div key={label} className="flex flex-col">
                    <dt className="text-label-2">{label}</dt>
                    <dd className={strong ? "font-medium text-danger" : ""}>{value}</dd>
                  </div>
                ))}
            </dl>
            {h.reason !== "barcode" && <p className="text-label-2">{t.recalls.unsure}</p>}
            <div className="mt-1 flex flex-col items-start gap-2">
              <a
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-tint hover:underline"
              >
                {t.recalls.official}
              </a>
              <button
                type="button"
                onClick={() => dismiss(h)}
                className="text-left font-medium text-tint hover:underline"
              >
                {t.recalls.dismiss}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
