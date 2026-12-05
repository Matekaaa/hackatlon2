"use client";

import { useState } from "react";
import { useSmallScreen } from "./usePagination";

// A <details> group that starts open or closed by screen size: `closedOnPhone`
// folds it on phones (<640px) and opens it on wider screens. Once the user
// opens or closes it, their choice stays.
export function useAutoOpen(closedOnPhone = true) {
  const small = useSmallScreen();
  const [mine, setMine] = useState<boolean | null>(null);
  const open = mine ?? !(closedOnPhone && small);
  return {
    open,
    onToggle: (e: React.SyntheticEvent<HTMLDetailsElement>) => {
      const now = e.currentTarget.open;
      if (now !== open) setMine(now);
    },
  };
}
