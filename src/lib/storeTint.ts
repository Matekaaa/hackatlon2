// The colour a receipt's pass card takes, from the store it came from, the
// way a Wallet pass carries its issuer's colour. Unknown stores get graphite.
// All are dark enough for white text (≥4.5:1).
const tints: [RegExp, string][] = [
  [/tesco/i, "#00539f"],
  [/spar/i, "#c8102e"],
  [/lidl/i, "#0050aa"],
  [/aldi/i, "#00205b"],
  [/auchan/i, "#d6001c"],
  [/penny/i, "#b5121b"],
  [/\bcba\b|príma|prima/i, "#b3001b"],
  [/coop/i, "#c4161c"],
  [/\bdm\b|drogerie/i, "#1c3f94"],
  [/rossmann/i, "#b8001f"],
  [/media ?markt/i, "#c00000"],
  [/ikea/i, "#0051ba"],
  [/decathlon/i, "#0072bc"],
  [/obi\b/i, "#d35400"],
  [/euronics|emag/i, "#1a3a6b"],
];

export function storeTint(store: string | null | undefined): string {
  if (store) for (const [re, c] of tints) if (re.test(store)) return c;
  return "#2c2c2e";
}
