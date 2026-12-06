"use client";

import ViewSwitch from "./ViewSwitch";
import { useT } from "./useT";
import { setItemView, useItemView } from "@/lib/store";

// The view every item page opens in.
export default function ItemViewSetting() {
  const view = useItemView();
  const { t } = useT();
  return (
    <div className="mt-4 flex min-h-11 items-center gap-3 text-sm">
      <ViewSwitch value={view} onChange={setItemView} />
      {view === "detailed" ? t.item.detailedView : t.item.compactView}
    </div>
  );
}
