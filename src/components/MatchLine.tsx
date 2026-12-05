"use client";

import { useState } from "react";
import { useT } from "./useT";
import { useMoney } from "./useMoney";
import { MATCH_THRESHOLD, type LineMatch } from "@/lib/match/types";
import { looseMatch, needsPick } from "@/lib/match/pick";
import { CATEGORY_FLOOR } from "@/lib/savings/equivalents";
import Icon from "./Icon";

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
    return <Picker match={match} onPick={pick} open={changing} />;
  }

  const change = onPick && (match.confirmed || loose) && match.candidates.length > 0 && (
    <button
      type="button"
      onClick={() => setChanging(true)}
      className="font-medium text-tint hover:underline"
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
      <span data-testid="match-line" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-footnote text-label-3">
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
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-footnote text-label-2"
    >
      <span className="min-w-0 break-words">
        {t.match.label}: {match.name}
        {match.chain && ` · ${match.chain}`}
        {match.packSize && ` · ${match.packSize}`}
      </span>
      <span
        data-testid="match-confidence"
        data-unsure={unsure}
        className={`rounded-full px-2 py-0.5 text-caption font-medium whitespace-nowrap ${
          unsure ? "bg-warn-soft text-warn" : "bg-tint-soft text-tint"
        }`}
      >
        {match.confirmed
          ? t.match.confirmed
          : loose
            ? t.match.loose
            : `${unsure ? `${t.match.unsure}, ` : ""}${t.match.confidence(pct)}`}
      </span>
      {ask && repeat && onPick && <span className="text-label-3">{t.match.sameAsAbove}</span>}
      {change}
    </span>
  );
}

// The three candidates as buttons, closest first, then "None of these".
// Folded on every screen until tapped, so a long receipt stays short; it opens
// at once when the user asked to change a confirmed match.
function Picker({
  match,
  onPick,
  open,
}: {
  match: LineMatch;
  onPick: (ean: string | null) => void;
  open: boolean;
}) {
  const { t } = useT();
  const { fmt } = useMoney();
  return (
    <details data-testid="match-picker" open={open} className="group/pick flex flex-col overflow-hidden rounded-xl bg-warn-soft text-subhead">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 font-semibold text-warn [&::-webkit-details-marker]:hidden">
        <Icon name="alert" size={16} className="shrink-0" />
        <span className="flex-1">{t.match.ask}</span>
        <Icon name="chevronRight" size={16} strokeWidth={2.25} className="shrink-0 transition-transform group-open/pick:rotate-90" />
      </summary>
      <span className="mx-1.5 flex flex-col overflow-hidden rounded-lg bg-cell">
        {match.candidates.slice(0, 3).map((c) => (
          <button
            key={c.ean}
            type="button"
            data-testid="match-candidate"
            onClick={() => onPick(c.ean)}
            aria-pressed={match.confirmed === true && match.ean === c.ean}
            className="flex min-h-11 items-baseline justify-between gap-3 border-b border-sep px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-fill active:bg-cell-press"
          >
            <span className="min-w-0 break-words">
              {c.name}
              {c.packSize && <span className="text-label-2"> · {c.packSize}</span>}
            </span>
            {c.minPrice != null && (
              <span className="shrink-0 text-footnote text-label-2 tabular-nums">{t.match.from(fmt(c.minPrice))}</span>
            )}
          </button>
        ))}
      </span>
      <button
        type="button"
        data-testid="match-none"
        onClick={() => onPick(null)}
        className="min-h-11 self-start px-3 font-medium text-tint hover:underline"
      >
        {t.match.noneOfThese}
      </button>
    </details>
  );
}
