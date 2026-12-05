"use client";

import { useEffect, useState } from "react";

// A headline number that counts up once, when it first appears: fast at
// first, settling at the end. Later changes show the new value at once, and
// reduced motion skips the count. `format` keeps the app's own currency text.
// It mounts in the browser (the totals come from local storage), so the
// first render can already start from 0 without a flash of the final value.
export default function CountUp({
  value,
  format,
  duration = 900,
  className = "",
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  className?: string;
}) {
  const [shown, setShown] = useState<number | null>(() =>
    typeof window !== "undefined" &&
    value > 0 &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : null,
  );
  const [target] = useState(value); // the value the count runs to

  useEffect(() => {
    if (shown === null) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setShown(p >= 1 ? null : Math.round(target * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Runs once on mount; `shown` is read only to skip when not counting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration]);

  return <span className={`tabular-nums ${className}`}>{format(shown === null || value !== target ? value : shown)}</span>;
}
