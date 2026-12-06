// Drops Árfigyelő candidates a receipt line cannot be: the wrong kind of
// product (beer vs shower gel), the wrong kind or size of pack (750 g vs
// 500 ml), or another brand ("COORS SÖR" vs anything not Coors).
// Pure, no database: the eval scripts and unit tests use it too.
// Relative .ts imports: scripts run this file with Node.

import { abbreviations, normalize, parsePack, searchWords } from "./normalize.ts";
import { GENERIC_WORDS, OWN_BRAND_TOKENS } from "../savings/equivalents.ts";
import type { Pack } from "./normalize.ts";

type GateLine = { rawName: string; productNameHu?: string; category: string };
type GateCand = {
  name: string;
  categoryId: string | null;
  unit: string | null;
  pack: Pack | null;
  // Closest size fit of the candidate (pack column or size in its name) to
  // the line's pack: 1 same size, 0 other kind of unit, null unknown.
  packFit?: number | null;
};

// Árfigyelő category ids (checked in the 2026-12-05 file): 1-125 food,
// 126-163 drugstore and household. 129 is foil, bought in both.
const FOOD_MAX = 125;
const LAST_ID = 163;
const FOIL = 129;
const SIZE_MIN = 0.7; // smaller / larger pack, about ±30 %

// Product words that the brand rule must not read as a brand. Extend freely.
export const NOT_BRANDS = new Set<string>(["barna"]); // "BARNA KENYER": the category says "félbarna"

const abbrevWords = new Set(
  Object.entries(abbreviations).flatMap(([k, v]) => [k, ...v.split(" ")]),
);

// Normalised words of every Árfigyelő category name.
export function vocabOf(categoryNames: string[]): Set<string> {
  return new Set(categoryNames.flatMap((n) => normalize(n).split(" ")).filter((w) => w.length >= 2));
}

function categoryOk(lineCat: string, id: string | null): boolean {
  if (lineCat === "pets") return false;
  const n = Number(id);
  if (!id || !Number.isInteger(n) || n < 1 || n > LAST_ID) return true;
  if (n === FOIL) return true;
  if (lineCat === "groceries") return n <= FOOD_MAX;
  if (lineCat === "drugstore") return n > FOOD_MAX;
  return true;
}

function sizeOk(linePack: Pack | null, c: GateCand): boolean {
  if (!linePack) return true;
  if (c.packFit != null) return c.packFit >= SIZE_MIN;
  if (c.pack) return true; // no fit computed: leave it
  const u = (c.unit ?? "").toLowerCase();
  if (u === "kg" && linePack.unit === "ml") return false;
  if (u === "l" && linePack.unit === "g") return false;
  return true;
}

// The brand printed first on the line, or null when that word is a product
// word, an abbreviation or a chain's own brand.
export function lineBrand(rawName: string, vocab: Set<string>): string | null {
  const w = searchWords(rawName, false)[0];
  if (!w || !/^[a-z]{3,}$/.test(w)) return null;
  if (OWN_BRAND_TOKENS.has(w) || GENERIC_WORDS.has(w) || NOT_BRANDS.has(w) || abbrevWords.has(w)) return null;
  for (const v of vocab) {
    if (v === w) return null;
    if (v.length >= 4 && w.length >= 4 && (v.startsWith(w) || w.startsWith(v))) return null;
  }
  return w;
}

function hasBrand(name: string, brand: string): boolean {
  const words = normalize(name).split(" ");
  // "L'Oréal" normalises to "l oreal": two words can make the brand.
  return words.some((x, i) => x.startsWith(brand) || (x + (words[i + 1] ?? "")).startsWith(brand));
}

export function gate<C extends GateCand>(line: GateLine, candidates: C[], vocab: Set<string>): C[] {
  const linePack = parsePack(line.rawName) ?? parsePack(line.productNameHu ?? "");
  const brand = lineBrand(line.rawName, vocab);
  return candidates.filter(
    (c) => categoryOk(line.category, c.categoryId) && sizeOk(linePack, c) && (!brand || hasBrand(c.name, brand)),
  );
}
