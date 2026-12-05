"use client";

import { useState } from "react";
import { useT } from "./useT";
import { useMoney } from "./useMoney";
import { MATCH_THRESHOLD, type LineMatch } from "@/lib/match/types";
import { looseMatch, needsPick } from "@/lib/match/pick";
import { CATEGORY_FLOOR } from "@/lib/savings/equivalents";

// One line's Árfigyelő product, with how sure the match is. With `onPick`
// (F4), an unsure match asks the user to tap the right one of its candidates,
// closest first, or "None of these"; a confirmed one can be changed. It only
// asks when the user's answer is needed: not for an obvious by-the-kilo
// match, and only once for lines that repeat an earlier one (`repeat`).
export default function MatchLine({
  match,
  line,
  repeat,
  onPick,
}: {
  match: LineMatch;
  line?: { rawName: string; quantity: number };
  repeat?: boolean;
  onPick?: (ean: string | null) => void;
}) {
  const { t } = useT();
  const [changing, setChanging] = useState(false);
  const pick = (ean: string | null) => {
    setChanging(false);
    onPick?.(ean);
  };

  const loose = !match.confirmed && looseMatch(match, line);
  const ask = needsPick(match, line);
  if (onPick && match.candidates.length > 0 && (changing || (ask && !repeat))) {
    return <Picker match={match} onPick={pick} />;
  }

  const change = onPick && (match.confirmed || loose) && match.candidates.length > 0 && (
    <button
      type="button"
      onClick={() => setChanging(true)}
      className="text-emerald-700 underline hover:no-underline dark:text-emerald-400"
    >
      {t.match.change}
    </button>
  );

  if (!match.ean) {
    // No exact product, but the savings report can still compare it with
    // similar products of the same Árfigyelő category (F5b).
    const similar =
      match.categoryName && (match.categoryConfidence ?? 0) >= CATEGORY_FLOOR ? match.categoryName : null;
    return (
      <span data-testid="match-line" className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-stone-400">
        <span>
          {t.match.label}:{" "}
          {match.confirmed ? t.match.confirmedNone : similar ? t.match.similar(similar) : t.match.none}
        </span>
        {change}
      </span>
    );
  }
  const unsure = !match.confirmed && !loose && match.confidence < MATCH_THRESHOLD;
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
        {match.confirmed
          ? t.match.confirmed
          : loose
            ? t.match.loose
            : `${unsure ? `⚠ ${t.match.unsure}, ` : ""}${t.match.confidence(pct)}`}
      </span>
      {ask && repeat && onPick && <span className="text-stone-500">{t.match.sameAsAbove}</span>}
      {change}
    </span>
  );
}

// The three candidates as buttons, closest first, then "None of these".
function Picker({ match, onPick }: { match: LineMatch; onPick: (ean: string | null) => void }) {
  const { t } = useT();
  const { fmt } = useMoney();
  return (
    <span
      data-testid="match-picker"
      className="mt-1 flex flex-col gap-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs dark:border-amber-900 dark:bg-amber-950/30"
    >
      <span className="font-medium text-amber-900 dark:text-amber-100">⚠ {t.match.ask}</span>
      {match.candidates.slice(0, 3).map((c) => (
        <button
          key={c.ean}
          type="button"
          data-testid="match-candidate"
          onClick={() => onPick(c.ean)}
          aria-pressed={match.confirmed === true && match.ean === c.ean}
          className="flex items-baseline justify-between gap-2 rounded-md border border-stone-200 bg-white px-2 py-1.5 text-left text-stone-800 hover:border-emerald-500 hover:bg-emerald-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-emerald-950/40"
        >
          <span className="min-w-0 break-words">
            {c.name}
            {c.packSize && <span className="text-stone-500"> · {c.packSize}</span>}
          </span>
          {c.minPrice != null && (
            <span className="shrink-0 text-stone-500 tabular-nums">{t.match.from(fmt(c.minPrice))}</span>
          )}
        </button>
      ))}
      <button
        type="button"
        data-testid="match-none"
        onClick={() => onPick(null)}
        className="self-start rounded-md px-2 py-1 text-stone-600 underline hover:no-underline dark:text-stone-400"
      >
        {t.match.noneOfThese}
      </button>
    </span>
  );
}
