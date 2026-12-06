// Builds synthetic test receipts from REAL products in data/arfigyelo.db, so
// the right EAN of every line is known. Names are shortened to receipt style
// by fixed rules (not by the AI, which would make the test circular).
// Run: node scripts/make-test-receipts.ts [--images]
// Writes tests/fixtures/receipts/synthetic-NN.json (+ .png with --images).
// Receipts 08-10 are the held-out set: do not tune on their misses.
// With --sample <id>, renders only that app sample (src/lib/samples.ts) to
// public/samples/<id>.png in the same style, and touches nothing else.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { arfigyeloDbPath, openProducts } from "../src/lib/match/products.ts";

const OUT = path.join(process.cwd(), "tests", "fixtures", "receipts");
const COUNT = 10;
const HELD_OUT = new Set([8, 9, 10]);

// Deterministic random numbers, so the set is the same on every run.
let seed = 20261205;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];

const ownBrand: Record<string, string> = { tesco: "TS", spar: "SP", auchan: "AU", penny: "PE" };

const ascii = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

// "Mizo tejföl 20% 330 g" -> "MIZO TEJFOL 20% 330G" or "MIZO TEJF 20% 330G"
export function receiptName(name: string, packSize: number | null, packUnit: string | null) {
  let t = ascii(name).toUpperCase();
  // Pack sizes are printed in receipt form at the end; take them out first.
  t = t.replace(/\b\d+(?:[.,]\d+)?\s*(?:X\s*\d+(?:[.,]\d+)?\s*)?(KG|DKG|G|GR|ML|CL|DL|L|DB)\b\.?/g, " ");
  t = t.replace(/[^A-Z0-9%,. ]+/g, " ").replace(/\s+/g, " ").trim();
  const words = t.split(" ");
  const first = words[0]?.toLowerCase();
  if (ownBrand[first]) words[0] = ownBrand[first];
  const short = words.map((w, i) => {
    if (i === 0 || w.length <= 6 || /\d/.test(w)) return w;
    const r = rnd();
    if (r < 0.35) return w.slice(0, 4 + Math.floor(rnd() * 2)); // cut short
    if (r < 0.5) return w[0] + w.slice(1).replace(/[AEIOU]/g, ""); // drop vowels
    return w;
  });
  let out = short.join(" ");
  if (out.length > 22) out = out.slice(0, 22).replace(/\s+\S{0,2}$/, "").trim();
  const pack = receiptPack(packSize, packUnit);
  return pack ? `${out} ${pack}` : out;
}

function receiptPack(size: number | null, unit: string | null) {
  if (!size || !unit) return "";
  const u = ascii(unit).toLowerCase();
  const n = String(size).replace(".", ",");
  if (/^(kg|g|l|ml|db|dl|cl|dkg)$/.test(u)) return `${n}${u.toUpperCase()}`;
  return "";
}

type Row = {
  ean: string; name: string; chain: string; category_id: string | null; category_name: string | null;
  pack_size: number | null; pack_unit: string | null; min_price: number | null;
};

async function renderSample(id: string) {
  const { getSample } = await import("../src/lib/samples.ts");
  const s = getSample(id);
  if (!s) throw new Error(`No sample "${id}" in src/lib/samples.ts`);
  const file = path.join(process.cwd(), "public", s.image.replace(/\.png$/, ".json"));
  await renderImages([{ file, html: receiptHtml(s.raw as never, true) }]);
}

function main() {
  const si = process.argv.indexOf("--sample");
  if (si >= 0) return renderSample(process.argv[si + 1]);
  const db = openProducts();
  if (!db) throw new Error(`No table at ${arfigyeloDbPath()}. Run npm run data:arfigyelo first.`);
  const chains = (db.prepare("SELECT chain, COUNT(*) n FROM products GROUP BY chain ORDER BY n DESC").all() as { chain: string; n: number }[])
    .map((c) => c.chain);
  mkdirSync(OUT, { recursive: true });
  const images = process.argv.includes("--images");
  const made: { file: string; html: string }[] = [];

  for (let k = 1; k <= COUNT; k++) {
    const chain = chains[(k - 1) % chains.length];
    const rows = db
      .prepare("SELECT ean, name, chain, category_id, category_name, pack_size, pack_unit, min_price FROM products WHERE chain = ? AND min_price > 0 ORDER BY ean")
      .all(chain) as Row[];
    if (rows.length === 0) continue;
    const n = 8 + Math.floor(rnd() * 8);
    const chosen = new Map<string, Row>();
    while (chosen.size < Math.min(n, rows.length)) {
      const r = pick(rows);
      chosen.set(r.ean, r);
    }
    const drug = /dm|rossmann|m[uü]ller/i.test(chain);
    const sameNameQ = db.prepare("SELECT DISTINCT ean FROM products WHERE name_norm = (SELECT name_norm FROM products WHERE ean = ? LIMIT 1) ORDER BY ean");
    const sameName = (r: Row) => {
      const all = (sameNameQ.all(r.ean) as { ean: string }[]).map((x) => x.ean);
      return all.length > 1 ? all : r.ean;
    };
    const lines: Record<string, unknown>[] = [];
    for (const r of chosen.values()) {
      const qty = rnd() < 0.12 ? 2 : 1;
      const price = Math.round(r.min_price!);
      // What the reader would say for this product: Árfigyelő ids 1-125 are
      // food, 126-163 drugstore and household (src/lib/match/gate.ts).
      const id = Number(r.category_id);
      const cat = /allat|kutya|macska|kisallat/i.test(ascii(r.category_name ?? "")) ? "pets" : id > 0 ? (id <= 125 ? "groceries" : "drugstore") : drug ? "drugstore" : "groceries";
      lines.push({
        rawName: receiptName(r.name, r.pack_size, r.pack_unit),
        productName: "",
        productNameHu: "",
        quantity: qty,
        unitPrice: price,
        lineTotal: price * qty,
        category: cat,
        // Products listed under exactly the same name (Aldi often has
        // several EANs for one name) cannot be told apart: all count.
        expectedEan: sameName(r),
        expectedName: r.name,
        expectedKind: "consumable", // F6: groceries and drugstore products are used up
      });
      if (rnd() < 0.12) {
        lines.push({ rawName: "KEDVEZMENY", productName: "", productNameHu: "", quantity: 1, unitPrice: -200, lineTotal: -200, category: cat, expectedEan: null, expectedKind: "consumable" });
      }
    }
    if (!drug && rnd() < 0.6) {
      lines.push({ rawName: "BETETDIJ 0,5L PALACK", productName: "", productNameHu: "", quantity: 1, unitPrice: 50, lineTotal: 50, category: "other", expectedEan: null, expectedKind: "consumable" });
    }
    const total = lines.reduce((s, l) => s + (l.lineTotal as number), 0);
    const id = String(k).padStart(2, "0");
    const receipt = {
      id: `synthetic-${id}`,
      heldOut: HELD_OUT.has(k),
      store: `${chain} Budapest`,
      date: "2026-12-04",
      currency: "HUF",
      total,
      lines,
    };
    const file = path.join(OUT, `synthetic-${id}.json`);
    writeFileSync(file, JSON.stringify(receipt, null, 2) + "\n");
    made.push({ file, html: receiptHtml(receipt) });
    console.log(`${path.basename(file)}: ${chain}, ${lines.length} lines${receipt.heldOut ? " (held out)" : ""}`);
  }
  if (images) return renderImages(made);
}

function receiptHtml(r: { store: string; date: string; total: number; lines: Record<string, unknown>[] }, sample = false) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const rows = r.lines
    .map((l) => {
      const q = l.quantity as number;
      const qty = q !== 1 ? `<div class="q">${q} x ${l.unitPrice}</div>` : "";
      return `${qty}<div class="l"><span>${esc(String(l.rawName))}</span><span>${l.lineTotal}</span></div>`;
    })
    .join("");
  return `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#fff}#r{width:300px;padding:18px;font:13px/1.35 "DejaVu Sans Mono",monospace;color:#222}
.c{text-align:center}.l{display:flex;justify-content:space-between;gap:8px}.q{padding-left:12px}
hr{border:0;border-top:1px dashed #555}</style><div id="r">
<div class="c"><b>${esc(r.store.toUpperCase())}</b><br>${sample ? "MINTA NYUGTA – NEM VALÓS<br>SAMPLE RECEIPT" : "NYUGTA"}</div><hr>${rows}<hr>
<div class="l"><b>OSSZESEN</b><b>${r.total} Ft</b></div><div class="c">${r.date}</div></div>`;
}

async function renderImages(made: { file: string; html: string }[]) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  for (const m of made) {
    await page.setContent(m.html);
    await page.locator("#r").screenshot({ path: m.file.replace(/\.json$/, ".png") });
  }
  await browser.close();
  console.log(`Rendered ${made.length} receipt images.`);
}

await main();
