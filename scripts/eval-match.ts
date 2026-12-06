// Measures matching on test receipts whose right EAN per line is known.
// Run: npm run eval:match            (matcher only: printed names in, no reader)
//      npm run eval:match -- --full http://localhost:3000
//        (photo -> /api/receipt -> /api/match on a running server; needs a key)
// Sets: tests/fixtures/receipts/synthetic-*.json (08-10 held out),
//       sample.json and real/*.json. Lines with expectedEan null are skipped.
// PRD bar (F3): top match right on 7 of 10 lines.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { MATCH_MODEL } from "../src/lib/geminiModels.ts";
import { chainName } from "../src/lib/chains.ts";
import { matchable, matchLines } from "../src/lib/match/match.ts";
import { categoryVocab, dataInfo, findCandidates, isTrackedChain } from "../src/lib/match/products.ts";
import { gate } from "../src/lib/match/gate.ts";

type Line = {
  rawName: string; productName: string; productNameHu?: string; quantity: number;
  unitPrice: number; lineTotal: number; category: string; warrantyYears?: number;
  // One EAN, a list (variants the receipt cannot tell apart), "NONE" (a
  // product Árfigyelő does not list: right answer is no match), "TODO", or
  // null (not a product: deposit, bag, discount; skipped).
  expectedEan?: string | string[] | null; expectedName?: string;
};
type Fixture = { id: string; heldOut?: boolean; store: string; lines: Line[]; image?: string };

const DIR = path.join(process.cwd(), "tests", "fixtures", "receipts");
const args = process.argv.slice(2);
const full = args.includes("--full") ? args[args.indexOf("--full") + 1] ?? "http://localhost:3000" : null;

function load(): Record<string, Fixture[]> {
  const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as Fixture;
  const files = existsSync(DIR) ? readdirSync(DIR) : [];
  const synth = files.filter((f) => /^synthetic-\d+\.json$/.test(f)).map((f) => read(path.join(DIR, f)));
  const realDir = path.join(DIR, "real");
  const real = existsSync(realDir)
    ? readdirSync(realDir).filter((f) => f.endsWith(".json")).map((f) => read(path.join(realDir, f)))
    : [];
  const sample = existsSync(path.join(DIR, "sample.json")) ? [read(path.join(DIR, "sample.json"))] : [];
  return {
    "synthetic (tuning)": synth.filter((r) => !r.heldOut),
    "synthetic (held out)": synth.filter((r) => r.heldOut),
    sample,
    real,
  };
}

const ai = process.env.GEMINI_API_KEY
  ? { client: new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }), model: MATCH_MODEL }
  : null;

// Matcher only: the printed name (and a readable name if the fixture has one).
async function matchOnly(r: Fixture) {
  const res = await matchLines(r, ai);
  if (!res) throw new Error("No Árfigyelő table. Run npm run data:arfigyelo.");
  const chain = chainName(r.store);
  const tracked = isTrackedChain(chain);
  return r.lines.map((l, i) => {
    const texts = [l.rawName, l.productNameHu ?? ""].filter(Boolean);
    const top10 = matchable(l) ? gate(l, findCandidates(texts, tracked ? chain : null, 20), categoryVocab()).slice(0, 10) : [];
    return { got: res.matches[i], top10: top10.map((c) => c.ean) };
  });
}

// Full path through a running server, from the receipt photo.
async function matchFull(r: Fixture, base: string) {
  const img = path.join(DIR, r.image ?? `${r.id}.png`);
  const fd = new FormData();
  fd.set("file", new Blob([readFileSync(img)], { type: "image/png" }), path.basename(img));
  const read = await (await fetch(`${base}/api/receipt`, { method: "POST", body: fd })).json();
  if (!read.lines) throw new Error(`read failed: ${JSON.stringify(read)}`);
  const matched = await (
    await fetch(`${base}/api/match`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(read) })
  ).json();
  // Pair the read lines with the expected ones in order, products only.
  const got = (matched.lines as Line[] & { match?: unknown }[]).filter((l) => l.lineTotal > 0 && matchable(l as Line));
  let k = 0;
  return r.lines.map((l) => {
    if (!l.expectedEan || l.expectedEan === "TODO") return { got: null, top10: [] as string[] };
    const m = got[k++] as unknown as { match?: { ean: string | null; confidence: number; candidates: { ean: string }[] } };
    return { got: m?.match ?? null, top10: m?.match?.candidates.map((c) => c.ean) ?? [] };
  });
}

async function main() {
  const info = dataInfo();
  if (!info) throw new Error("No Árfigyelő table. Run npm run data:arfigyelo.");
  console.log(`Árfigyelő data ${info.fileDate}, ${info.rows} rows. Mode: ${full ? `full via ${full}` : "matcher only"}, rerank: ${ai ? "AI" : "fuzzy (no GEMINI_API_KEY)"}\n`);
  const sets = load();
  const summary: string[] = [];
  for (const [name, receipts] of Object.entries(sets)) {
    let n = 0, top1 = 0, inTop10 = 0, sure = 0, sureRight = 0, todo = 0;
    let none = 0, noneRight = 0;
    const misses: string[] = [];
    for (const r of receipts) {
      const res = full ? await matchFull(r, full) : await matchOnly(r);
      r.lines.forEach((l, i) => {
        if (l.expectedEan === "TODO") todo++;
        if (!l.expectedEan || l.expectedEan === "TODO") return;
        const { got, top10 } = res[i];
        if (l.expectedEan === "NONE") {
          if (!matchable(l)) return;
          none++;
          if (!got?.ean) noneRight++;
          else misses.push(`  ${r.id} "${l.rawName}" -> ${got.ean} (${(got as { name?: string }).name ?? "?"}, ${Math.round(got.confidence * 100)}%); want none (not in Árfigyelő)`);
          return;
        }
        const want = Array.isArray(l.expectedEan) ? l.expectedEan : [l.expectedEan];
        n++;
        const ok = !!got?.ean && want.includes(got.ean);
        if (ok) top1++;
        const in10 = want.some((e) => top10.includes(e));
        if (in10) inTop10++;
        if (got && got.confidence >= 0.7) { sure++; if (ok) sureRight++; }
        if (!ok) misses.push(`  ${r.id} "${l.rawName}" -> ${got?.ean ? `${got.ean} (${(got as { name?: string }).name ?? "?"})` : "none"}; want ${want.join("/")} ${l.expectedName ?? ""}${in10 ? " [in top 10]" : " [NOT in top 10]"}`);
      });
    }
    const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "n/a");
    const line = `${name}: ${receipts.length} receipts, ${n} lines. Top-1 ${top1}/${n} (${pct(top1, n)}), right EAN in top 10 ${pct(inTop10, n)}, sure (>=0.7) ${sure} of which right ${pct(sureRight, sure)}${none ? `; not in Árfigyelő: ${noneRight}/${none} correctly unmatched` : ""}${todo ? `; ${todo} lines still need their EAN looked up` : ""}`;
    console.log(line);
    if (misses.length && !name.includes("held out")) console.log(misses.join("\n"));
    if (misses.length && name.includes("held out")) console.log(`  (${misses.length} misses hidden: held-out set)`);
    console.log("");
    summary.push(line);
  }
  console.log("Summary\n" + summary.map((s) => "  " + s).join("\n"));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
