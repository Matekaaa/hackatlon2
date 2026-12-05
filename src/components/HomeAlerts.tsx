"use client";

import RecallCard from "./RecallCard";
import PriceDropCard from "./PriceDropCard";
import { usePriceDrops } from "./usePriceDrops";
import { useRecalls } from "./useRecalls";
import { useT } from "./useT";

// The home page warnings: recalls, then price drops. A card whose rows are
// all hidden leaves a thin outlined block to bring them back; when every
// warning is hidden, one block brings them all back.
export default function HomeAlerts() {
  const recalls = useRecalls();
  const drops = usePriceDrops();
  const { t } = useT();
  const shownR = recalls.hits.length > 0;
  const shownD = drops.hits.length > 0;

  if (!shownR && !shownD) {
    if (recalls.hidden + drops.hiddenCount === 0) return null;
    return (
      <HiddenBlock
        testId="show-all-hidden"
        onClick={() => {
          if (recalls.hidden) recalls.showHidden();
          if (drops.hiddenCount) drops.restoreHidden();
        }}
      >
        {t.overview.showAllHidden}
      </HiddenBlock>
    );
  }
  return (
    <>
      {shownR ? (
        <RecallCard />
      ) : recalls.hidden > 0 ? (
        <HiddenBlock testId="show-hidden-recalls" onClick={recalls.showHidden}>
          {t.priceDrops.showHidden(recalls.hidden)}
        </HiddenBlock>
      ) : null}
      {shownD ? (
        <PriceDropCard />
      ) : drops.hiddenCount > 0 ? (
        <HiddenBlock testId="show-hidden-drops" onClick={drops.restoreHidden}>
          {t.priceDrops.showHidden(drops.hiddenCount)}
        </HiddenBlock>
      ) : null}
    </>
  );
}

// Card-sized, empty but for its text, with a hairline outline.
function HiddenBlock({
  testId,
  onClick,
  children,
}: {
  testId: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="pressable w-full rounded-[18px] border-[0.5px] border-sep px-6 py-4 text-left text-subhead font-medium hover:bg-fill/40"
    >
      {children}
    </button>
  );
}
