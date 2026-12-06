"use client";

import { useT } from "./useT";
import { setCollectibleGuarantee, useCollectibleGuarantee } from "@/lib/store";

// Whether a drink moved to Valuables by hand gets the guarantee block too.
// Off by default; scanned collectibles always have it.
export default function CollectibleGuaranteeSetting() {
  const on = useCollectibleGuarantee();
  const { t } = useT();
  return (
    <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => setCollectibleGuarantee(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-emerald-600"
      />
      {t.settings.collectGuarantee}
    </label>
  );
}
