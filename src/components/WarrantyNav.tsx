"use client";

import Link from "next/link";
import { allItems, warrantyByCategory } from "@/lib/spending";
import { useReceipts } from "@/lib/store";
import { categoryText } from "@/lib/i18n";
import EmptyActions from "./EmptyActions";
import Icon from "./Icon";
import ExpiringSoon from "./ExpiringSoon";
import { useT } from "./useT";

// The Warranties index: help with a claim first, then return periods and
// guarantees (paid ones too) that run out soon, then every category that
// holds something with a guarantee, with how many are still running.
export default function WarrantyNav() {
  const items = allItems(useReceipts());
  const groups = warrantyByCategory(items);
  const { t, lang } = useT();

  // Nothing uploaded yet: no help banner either, only the way to add a receipt.
  if (items.length === 0) return <EmptyActions />;

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/warranties/help"
        className="pressable group flex items-center justify-between gap-4 rounded-[18px] bg-cell p-6 shadow-card"
      >
        <span className="text-title-2">{t.claim.bannerTitle}</span>
        <Icon name="chevronRight" size={20} strokeWidth={2} className="text-tint transition-transform group-hover:translate-x-0.5" />
      </Link>

      <ExpiringSoon items={items} />

      {groups.length === 0 ? (
        <EmptyActions title={t.warranty.noneYet} />
      ) : (
        <ul className="overflow-hidden rounded-[18px] bg-cell shadow-card">
          {groups.map(({ category: c, items, active }) => (
            <li key={c.slug} className="group/w">
              <Link
                href={`/warranties/${c.slug}`}
                title={t.warranty.navCountTitle(active, items.length - active)}
                className="flex items-center gap-4 pl-5 transition-colors hover:bg-fill/60"
              >
                <span className="flex min-w-0 flex-1 items-center gap-4 border-b border-sep py-4 pr-5 group-last/w:border-b-0">
                  <span className="min-w-0 flex-1">
                    <span className="block text-body">{categoryText(c, lang).name}</span>
                    <span className="block text-footnote text-label-2">
                      {t.warranty.under(active)}
                      {items.length > active && ` · ${t.warranty.expiredCount(items.length - active)}`}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={16} strokeWidth={2.25} className="text-label-3" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
