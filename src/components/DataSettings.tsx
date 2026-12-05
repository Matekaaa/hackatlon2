"use client";

import { useState } from "react";
import { useSession } from "@/lib/session";
import { clearReceipts, useReceipts } from "@/lib/store";
import { useT } from "./useT";

// Settings → Your data: downloading it (signed-in accounts only), how many
// receipts are saved, and deleting them all.
// Deleting removes them on the server too (only this user's), so it always
// asks first, with the count. The shared demo account cannot do it here:
// it would empty the demo for every visitor (Account has "Reset demo data").
export default function DataSettings() {
  const receipts = useReceipts();
  const session = useSession();
  const { t } = useT();
  const [asking, setAsking] = useState(false);
  const isDemo = session.status === "ready" && Boolean(session.user?.isDemo);
  const n = receipts.length;
  const canExport =
    session.status === "ready" &&
    session.mode !== "local" &&
    Boolean(session.user && session.user.id !== "local");

  return (
    <div className="mt-2 flex flex-col gap-3 text-sm text-label-2 dark:text-label-3">
      {canExport && (
        <div className="flex flex-col items-start gap-3 border-b border-sep/70 pb-4">
          <a
            href="/api/account/export"
            download
            data-testid="export-data"
            className="pressable rounded-full bg-fill px-4 py-1.5 text-subhead text-label hover:bg-fill-2"
          >
            {t.account.export}
          </a>
          <span className="text-footnote">{t.account.exportText}</span>
        </div>
      )}
      <div className="flex flex-col items-start gap-3">
        {n > 0 && !isDemo && !asking && (
          <button
            onClick={() => setAsking(true)}
            className="pressable rounded-full px-4 py-1.5 text-subhead text-danger ring-1 ring-danger/40 hover:bg-danger-soft"
          >
            {t.settings.deleteAll}
          </button>
        )}
        <span>{t.settings.saved(n)}</span>
      </div>
      {n > 0 && isDemo && (
        <p className="text-footnote">{t.settings.deleteAllDemo}</p>
      )}
      {asking && n > 0 && (
        <div
          role="alertdialog"
          aria-label={t.settings.deleteAll}
          className="flex flex-col gap-3 rounded-[14px] bg-danger-soft p-4 text-label"
        >
          <p>{t.settings.deleteAllAsk(n)}</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                clearReceipts();
                setAsking(false);
              }}
              className="pressable min-h-11 rounded-full bg-danger px-4 font-medium text-white hover:brightness-110"
            >
              {t.settings.deleteAllYes(n)}
            </button>
            <button
              autoFocus
              onClick={() => setAsking(false)}
              className="pressable min-h-11 rounded-full bg-fill px-4 hover:bg-fill-2"
            >
              {t.settings.deleteAllNo}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
