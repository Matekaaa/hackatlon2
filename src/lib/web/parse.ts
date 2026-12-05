// Turn a web search hit (title + snippet of a product page) into a price.
// Pure; tested on saved snippets in tests/fixtures/web/. Relative .ts imports.

import { normalize, parsePack, searchWords } from "../match/normalize.ts";
import { packToQty } from "../savings/equivalents.ts";

export type Hit = { url: string; title: string; description: string };
export type Parsed = {
  name: string;
  price: number;
  unit: "kg" | "l" | "db" | null;
  packQty: number | null;
  unitPrice: number | null;
};

const num = (s: string) => Number(s.replace(/\s/g, "").replace(/\./g, "").replace(",", "."));

// "Magyar Tejföl 20%. 0,8 kg1249 Ft/kg. ... 999Ft." -> 999 Ft, 0.8 kg, 1249 Ft/kg.
export function parseHit(hit: Hit): Parsed | null {
  const text = `${hit.title}. ${hit.description}`;
  const name = hit.title.replace(/\s*[|\-–]\s*(kifli|spar|auchan|tesco)[^|]*$/i, "").trim();
  // Shop snippets run units into numbers ("0,8 kg1249 Ft/kg") and list many
  // products: the first pack mentioned is the product's.
  const spaced = text.replace(/\b(kg|dkg|g|ml|cl|dl|l)(\d)/gi, "$1 $2");
  const first = spaced.match(/\d+(?:[.,]\d+)?\s*(?:kg|dkg|gr|g|ml|cl|dl|liter|lit|l|db)\b/i);
  const pack = first ? parsePack(first[0]) : null;
  const q = pack ? packToQty(pack) : null;
  const up = text.match(/(\d[\d\s]{0,7})\s*Ft\s*\/\s*(kg|l)\b/i);
  const unitPrice = up ? num(up[1]) : null;
  const prices = [...text.matchAll(/(\d[\d\s]{0,7})\s*Ft(?!\s*\/)/g)]
    .map((m) => num(m[1]))
    .filter((n) => n >= 50 && n <= 200000);
  if (prices.length === 0) return null;
  // With a pack and a unit price the pack price is about their product.
  let price = prices[0];
  if (q && unitPrice && q.unit !== "db") {
    const want = q.amount * unitPrice;
    const near = prices.find((p) => Math.abs(p - want) / want < 0.2);
    if (near) price = near;
    else return null; // numbers do not agree: do not guess
  }
  return {
    name,
    price,
    unit: q?.unit ?? (up ? (up[2].toLowerCase() as "kg" | "l") : null),
    packQty: q?.amount ?? null,
    unitPrice,
  };
}

// Share of the query's words found in the product name (0..1).
export function overlap(query: string, name: string): number {
  const words = searchWords(query);
  if (words.length === 0) return 0;
  const n = normalize(name);
  return words.filter((w) => n.includes(w)).length / words.length;
}
