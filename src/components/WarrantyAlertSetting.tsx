"use client";

import { useT } from "./useT";
import {
  setWarrantyAlertsEverywhere,
  useWarrantyAlertsEverywhere,
} from "@/lib/store";

// Whether the "!" for guarantees running out shows on every list, or only on
// the Warranties pages.
export default function WarrantyAlertSetting() {
  const on = useWarrantyAlertsEverywhere();
  const { t } = useT();
  return (
    <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => setWarrantyAlertsEverywhere(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-emerald-600"
      />
      {t.settings.alertEverywhere}
    </label>
  );
}
