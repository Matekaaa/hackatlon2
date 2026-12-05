"use client";

import { useState, useSyncExternalStore } from "react";
import { askNotify, notify, notifyPermission } from "@/lib/notify";
import { setDropConsumables, setDropNotify, useDropConsumables, useDropNotify } from "@/lib/store";
import { useT } from "./useT";

const noop = () => () => {};

// Settings: turn price drop notifications on (asks the browser) or off.
export default function PriceDropNotify() {
  const on = useDropNotify();
  const consumables = useDropConsumables();
  const { t } = useT();
  const initial = useSyncExternalStore(noop, notifyPermission, () => "default" as const);
  const [perm, setPerm] = useState<string | null>(null);
  const permission = perm ?? initial;
  const enabled = on && permission === "granted";
  return (
    <div className="mt-4 flex flex-col gap-2 text-sm">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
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
          className="h-5 w-5 shrink-0 accent-emerald-600"
        />
        {t.priceDrops.notifyLabel}
      </label>
      {permission === "denied" && <p className="text-danger">{t.priceDrops.notifyBlocked}</p>}
      {permission === "unsupported" && <p className="text-label-2">{t.priceDrops.notifyUnsupported}</p>}
      {enabled && (
        <button
          type="button"
          onClick={() => notify(t.priceDrops.testTitle, t.priceDrops.testBody, "/", "afterbuy-test")}
          className="self-start pressable rounded-full bg-fill px-3 py-1 hover:bg-fill-2"
        >
          {t.priceDrops.notifyTest}
        </button>
      )}
      <p className="text-xs text-label-2">{t.priceDrops.notifyLimit}</p>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          data-testid="drop-consumables"
          checked={consumables}
          onChange={(e) => setDropConsumables(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-emerald-600"
        />
        {t.priceDrops.consumablesLabel}
      </label>
    </div>
  );
}
