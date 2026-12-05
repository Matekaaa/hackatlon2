"use client";

import { useState, useSyncExternalStore } from "react";
import { askNotify, notify, notifyPermission } from "@/lib/notify";
import { setDropNotify, useDropNotify } from "@/lib/store";
import { useT } from "./useT";

const noop = () => () => {};

// Settings: turn price drop notifications on (asks the browser) or off.
export default function PriceDropNotify() {
  const on = useDropNotify();
  const { t } = useT();
  const initial = useSyncExternalStore(noop, notifyPermission, () => "default" as const);
  const [perm, setPerm] = useState<string | null>(null);
  const permission = perm ?? initial;
  const enabled = on && permission === "granted";
  return (
    <div className="mt-4 flex flex-col gap-2 text-sm">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          data-testid="drop-notify"
          checked={enabled}
          disabled={permission === "unsupported"}
          onChange={async (e) => {
            if (!e.target.checked) return setDropNotify(false);
            const ok = await askNotify();
            setPerm(notifyPermission());
            setDropNotify(ok);
          }}
          className="h-4 w-4 accent-emerald-600"
        />
        {t.priceDrops.notifyLabel}
      </label>
      {permission === "denied" && <p className="text-red-600">{t.priceDrops.notifyBlocked}</p>}
      {permission === "unsupported" && <p className="text-stone-500">{t.priceDrops.notifyUnsupported}</p>}
      {enabled && (
        <button
          type="button"
          onClick={() => notify(t.priceDrops.testTitle, t.priceDrops.testBody, "/", "afterbuy-test")}
          className="self-start rounded-full border border-stone-300 px-3 py-1 hover:bg-stone-100 dark:border-stone-600 dark:hover:bg-stone-800"
        >
          {t.priceDrops.notifyTest}
        </button>
      )}
      <p className="text-xs text-stone-500">{t.priceDrops.notifyLimit}</p>
    </div>
  );
}
