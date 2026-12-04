export const ft = (n: number) =>
  `${Math.round(n).toLocaleString("hu-HU")} Ft`;

// Counts in badges and short labels stop at 99+, so long lists can't
// stretch the layout. Tooltips keep the exact number.
export const capCount = (n: number) => (n > 99 ? "99+" : String(n));
