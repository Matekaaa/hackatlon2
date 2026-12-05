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
    <label className="mt-4 flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => setWarrantyAlertsEverywhere(e.target.checked)}
        className="h-4 w-4 accent-emerald-600"
      />
      {t.settings.alertEverywhere}
    </label>
  );
}
