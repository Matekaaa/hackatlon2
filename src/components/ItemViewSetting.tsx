"use client";

import ViewSwitch from "./ViewSwitch";
import { useT } from "./useT";
import { useSmallScreen } from "./usePagination";
import { setItemView, setItemViewAuto, useItemView, useItemViewAuto } from "@/lib/store";

// The view every item page opens in, and whether it follows the screen size
// instead (phones compact, larger screens detailed), which greys the switch.
export function useOpeningView() {
  const stored = useItemView();
  const auto = useItemViewAuto();
  const small = useSmallScreen();
  return auto ? (small ? "compact" : "detailed") : stored;
}

export default function ItemViewSetting() {
  const view = useOpeningView();
  const auto = useItemViewAuto();
  const { t } = useT();
  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className={`flex min-h-11 items-center gap-3 text-sm ${auto ? "opacity-50" : ""}`}>
        <ViewSwitch value={view} onChange={setItemView} disabled={auto} />
        {view === "detailed" ? t.item.detailedView : t.item.compactView}
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => setItemViewAuto(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-emerald-600"
        />
        {t.item.viewAuto}
      </label>
    </div>
  );
}
