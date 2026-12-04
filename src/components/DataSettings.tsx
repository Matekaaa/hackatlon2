"use client";

import { clearReceipts, useReceipts } from "@/lib/store";
import { useT } from "./useT";

export default function DataSettings() {
  const receipts = useReceipts();
  const { t } = useT();
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600 dark:text-stone-400">
      <span>{t.settings.saved(receipts.length)}</span>
      {receipts.length > 0 && (
        <button
          onClick={clearReceipts}
          className="rounded-full border border-red-300 px-4 py-1.5 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
        >
          {t.settings.deleteAll}
        </button>
      )}
    </div>
  );
}
