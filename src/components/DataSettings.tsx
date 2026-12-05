"use client";

import { clearReceipts, useReceipts } from "@/lib/store";
import { useT } from "./useT";

export default function DataSettings() {
  const receipts = useReceipts();
  const { t } = useT();
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm text-label-2 dark:text-label-3">
      <span>{t.settings.saved(receipts.length)}</span>
      {receipts.length > 0 && (
        <button
          onClick={clearReceipts}
          className="rounded-full ring-1 ring-danger/40 px-4 py-1.5 text-danger hover:bg-danger-soft"
        >
          {t.settings.deleteAll}
        </button>
      )}
    </div>
  );
}
