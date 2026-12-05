"use client";

import { useT } from "./useT";
import { setRecallMarks, useRecallMarks } from "@/lib/store";

// Whether the red "R" for a recalled product shows on every list.
export default function RecallMarkSetting() {
  const on = useRecallMarks();
  const { t } = useT();
  return (
    <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => setRecallMarks(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-emerald-600"
      />
      {t.recalls.markSetting}
    </label>
  );
}
