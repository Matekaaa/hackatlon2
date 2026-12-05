"use client";

import { useT } from "./useT";
import { MATCH_THRESHOLD, type LineMatch } from "@/lib/match/types";

// One line's Árfigyelő product, with how sure the match is.
export default function MatchLine({ match }: { match: LineMatch }) {
  const { t } = useT();
  if (!match.ean) {
    return (
      <span data-testid="match-line" className="mt-0.5 block text-xs text-stone-400">
        {t.match.label}: {t.match.none}
      </span>
    );
  }
  const unsure = match.confidence < MATCH_THRESHOLD;
  const pct = Math.round(match.confidence * 100);
  return (
    <span
      data-testid="match-line"
      title={match.reason}
      className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-stone-600 dark:text-stone-400"
    >
      <span className="min-w-0 break-words">
        {t.match.label}: {match.name}
        {match.chain && ` · ${match.chain}`}
        {match.packSize && ` · ${match.packSize}`}
      </span>
      <span
        data-testid="match-confidence"
        data-unsure={unsure}
        className={`rounded-full px-1.5 py-0.5 whitespace-nowrap ${
          unsure
            ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
            : "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100"
        }`}
      >
        {unsure ? `⚠ ${t.match.unsure}, ` : ""}
        {t.match.confidence(pct)}
      </span>
    </span>
  );
}
