// Text helpers shared by the Árfigyelő loader (scripts/) and the matcher.
// No imports with "@/": the scripts run this file directly with Node.

// Lowercase, no accents, only letters, digits and single spaces.
// Decimal commas stay as dots so "2,8%" and "2.8%" compare equal; any other
// dot splits words ("CSIR.MELLF.GMO", "PARADICSOM K.250G").
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[^a-z0-9.%]+/g, " ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Common shorthand on Hungarian receipts, already normalised (no accents).
// Keys are whole words as printed; values replace them. Extend freely.
export const abbreviations: Record<string, string> = {
  ts: "tesco",
  sp: "spar",
  kp: "kenyer",
  keny: "kenyer",
  tejf: "tejfol",
  tf: "tejfol",
  tj: "tej",
  jogh: "joghurt",
  pap: "paprika",
  parad: "paradicsom",
  burg: "burgonya",
  krumpli: "burgonya",
  hagy: "hagyma",
  vh: "vorshagyma",
  csirk: "csirke",
  sert: "sertes",
  marh: "marha",
  szel: "szelet",
  asv: "asvanyviz",
  asvviz: "asvanyviz",
  szensavm: "szensavmentes",
  ssm: "szensavmentes",
  dusz: "duszitott",
  ui: "uditoital",
  udito: "uditoital",
  csok: "csokolade",
  csoki: "csokolade",
  kek: "keksz",
  toj: "tojas",
  marg: "margarin",
  teszt: "teszta",
  mos: "mosogato",
  toalp: "toalettpapir",
  tp: "toalettpapir",
  fogkr: "fogkrem",
  samp: "sampon",
  tusf: "tusfurdo",
  dezo: "dezodor",
};

// Pack size as base units: grams, millilitres or pieces.
export type Pack = { qty: number; unit: "g" | "ml" | "db" };

const unitFactor: Record<string, [number, Pack["unit"]]> = {
  kg: [1000, "g"],
  g: [1, "g"],
  gr: [1, "g"],
  dkg: [10, "g"],
  l: [1000, "ml"],
  lit: [1000, "ml"],
  liter: [1000, "ml"],
  dl: [100, "ml"],
  cl: [10, "ml"],
  ml: [1, "ml"],
  db: [1, "db"],
  pcs: [1, "db"],
  pc: [1, "db"],
  x: [1, "db"],
};

// "1KG" -> 1000 g, "0,5L" -> 500 ml, "6X0,5L" -> 3000 ml, "330 g" -> 330 g,
// "10DB" -> 10 db. Returns null when the text has no pack size.
// A weighed line ("0,734 KG x 1290") is not a pack: callers pass names only.
export function parsePack(text: string): Pack | null {
  const t = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/(\d),(\d)/g, "$1.$2");
  const multi = t.match(/(\d+)\s*[x*]\s*(\d+(?:\.\d+)?)\s*(kg|dkg|gr|g|ml|cl|dl|l|liter|lit)\b/);
  if (multi) {
    const [f, u] = unitFactor[multi[3]];
    return { qty: round(parseInt(multi[1]) * parseFloat(multi[2]) * f), unit: u };
  }
  const re = /(\d+(?:\.\d+)?)\s*(kg|dkg|gr|g|ml|cl|dl|liter|lit|l|db|pcs|pc)\b/g;
  let last: Pack | null = null;
  for (const m of t.matchAll(re)) {
    const [f, u] = unitFactor[m[2]];
    last = { qty: round(parseFloat(m[1]) * f), unit: u };
  }
  return last;
}

// Pack from the separate size and unit columns of the Árfigyelő table,
// e.g. (0.5, "l") or (500, "g"). Unknown units give null.
export function packFrom(size: number | null, unit: string | null): Pack | null {
  if (size == null || !Number.isFinite(size) || size <= 0 || !unit) return null;
  const u = normalize(unit).replace(/\s/g, "");
  const hit = unitFactor[u];
  return hit ? { qty: round(size * hit[0]), unit: hit[1] } : null;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

// 1 for the same size, falling towards 0 as sizes drift apart; 0 for
// different kinds of unit. null when either side is unknown.
export function packSimilarity(a: Pack | null, b: Pack | null): number | null {
  if (!a || !b) return null;
  if (a.unit !== b.unit) return 0;
  const r = Math.min(a.qty, b.qty) / Math.max(a.qty, b.qty);
  return r;
}

// Words for searching: normalised, abbreviations expanded, pack-size and
// percentage tokens dropped (pack size is compared separately).
// Shorthand that spans punctuation, replaced before normalising.
const phrases: [RegExp, string][] = [
  // Tax-group code some chains print before the name ("C00 Lime 500g" at Aldi).
  [/^\s*[a-z]\d{2}\s+/i, ""],
  // Cherry tomato is koktélparadicsom in the table.
  [/\bcherry\s*-?\s*parad/gi, "koktel parad"],
  [/\bh\s*&\s*s\b/gi, "head shoulders"],
  [/\bmr\.?\s*muscle\b/gi, "mr muscle"],
  [/\bl\s*'?\s*oreal\b/gi, "loreal"],
];

// `expand: false` keeps the words as printed (shop data often uses the same
// shorthand, e.g. Tesco lists "TS VÉRNARANCS 1KG").
export function searchWords(text: string, expand = true): string[] {
  const t = phrases.reduce((acc, [re, to]) => acc.replace(re, to), text);
  return normalize(t)
    .split(" ")
    .map((w) => (expand ? (abbreviations[w] ?? w) : w))
    .filter((w) => w.length >= 2)
    .filter((w) => !/^\d+(\.\d+)?(kg|dkg|gr|g|ml|cl|dl|l|db|x)?$/.test(w))
    .filter((w) => !/^\d+x\d/.test(w));
}

export function formatPack(p: Pack | null): string | undefined {
  if (!p) return undefined;
  if (p.unit === "g") return p.qty >= 1000 ? `${round(p.qty / 1000)} kg` : `${p.qty} g`;
  if (p.unit === "ml") return p.qty >= 1000 ? `${round(p.qty / 1000)} l` : `${p.qty} ml`;
  return `${p.qty} db`;
}
