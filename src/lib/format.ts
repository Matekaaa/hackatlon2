export const ft = (n: number) =>
  `${Math.round(n).toLocaleString("hu-HU")} Ft`;

// Counts in badges and short labels stop at 99+, so long lists can't
// stretch the layout. Tooltips keep the exact number.
export const capCount = (n: number) => (n > 99 ? "99+" : String(n));

// When something happened (an ISO timestamp, local time), as a phrase that
// fits "…uploaded on ___" / "…feltöltötted ___": "5 Dec 2026" or
// "2026. december 5-én" (Hungarian picks -án/-én/-jén by the day).
export function fmtOn(iso: string, lang: "en" | "hu") {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  if (lang === "en") {
    return new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "short", day: "numeric" }).format(d);
  }
  const day = d.getDate();
  const month = new Intl.DateTimeFormat("hu-HU", { month: "long" }).format(d);
  return `${d.getFullYear()}. ${month} ${day}-${huDaySuffix(day)}`;
}

// 1 → "jén" (elsején); 2, 3, 6, 8, 13, 16, 18, 20, 23, 26, 28, 30 → "án"; the rest → "én".
export function huDaySuffix(day: number) {
  if (day === 1) return "jén";
  return [2, 3, 6, 8, 13, 16, 18, 20, 23, 26, 28, 30].includes(day) ? "án" : "én";
}
