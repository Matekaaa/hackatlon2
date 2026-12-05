// Which other retailer would the savings report (F5) pick for each test basket?
// Run: npm run eval:savings
// For every test receipt (tests/fixtures/receipts: synthetic, sample, real/)
// the report runs twice: with the right EANs (expectedEan, perfect matching)
// and with the live F3 matcher. Uses data/arfigyelo.db if it exists, else
// loads tests/fixtures/arfigyelo-e2e.xlsx into data/e2e-arfigyelo.db (a small
// slice, so coverage there is lower than on the full file).

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { MATCH_MODEL } from "../src/lib/geminiModels.ts";
import { matchLines } from "../src/lib/match/match.ts";
import { dataInfo } from "../src/lib/match/products.ts";
import { tablePrices } from "../src/lib/savings/prices.ts";
import { buildReport } from "../src/lib/savings/report.ts";
import type { SavingsReport } from "../src/lib/savings/types.ts";

type Line = {
  rawName: string; productName: string; productNameHu?: string; quantity: number;
  unitPrice: number; lineTotal: number; category: string; expectedEan?: string | string[] | null;
};
type Fixture = { id: string; heldOut?: boolean; store: string; date?: string; currency?: string; lines: Line[] };

const DIR = path.join(process.cwd(), "tests", "fixtures", "receipts");
let usedFixtureTable = false;
if (!process.env.ARFIGYELO_DB_PATH && !existsSync(path.join(process.cwd(), "data", "arfigyelo.db"))) {
  process.env.ARFIGYELO_DB_PATH = path.join(process.cwd(), "data", "e2e-arfigyelo.db");
  usedFixtureTable = true;
  execFileSync(
    process.execPath,
    ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--disable-warning=ExperimentalWarning", "scripts/load-arfigyelo.ts", "tests/fixtures/arfigyelo-e2e.xlsx", "--date", "2026-12-01"],
    { stdio: "ignore" },
  );
}

const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as Fixture;
const files = readdirSync(DIR);
const realDir = path.join(DIR, "real");
const sets: Record<string, Fixture[]> = {
  synthetic: files.filter((f) => /^synthetic-\d+\.json$/.test(f)).map((f) => read(path.join(DIR, f))),
  sample: existsSync(path.join(DIR, "sample.json")) ? [read(path.join(DIR, "sample.json"))] : [],
  real: existsSync(realDir) ? readdirSync(realDir).filter((f) => f.endsWith(".json")).map((f) => read(path.join(realDir, f))) : [],
};

const ai = process.env.GEMINI_API_KEY
  ? { client: new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }), model: MATCH_MODEL }
  : null;

async function main() {
  const info = dataInfo();
  const prices = tablePrices();
  if (!info || !prices) throw new Error("No Árfigyelő table. Run npm run data:arfigyelo.");
  console.log(
    `Árfigyelő data ${info.fileDate}, ${info.rows} rows${usedFixtureTable ? " (small test slice, tests/fixtures/arfigyelo-e2e.xlsx)" : ""}. Live matcher rerank: ${ai ? "AI" : "fuzzy (no GEMINI_API_KEY)"}\n`,
  );
  const fmt = (x: SavingsReport) =>
    x.best ? `${x.best.chain} saves ${x.best.saving} Ft, ${x.best.lines} of ${x.best.of} identified lines priced there (${x.best.sameLines} same, ${x.best.equivalentLines} equivalent)` : x.state;
  const cached = process.argv.includes("--substitutions");
  for (const [name, receipts] of Object.entries(sets)) {
    const tot = { grocery: 0, exact: 0, equiv: 0, withBestExact: 0, withBestEquiv: 0 };
    const subs: string[] = [];
    for (const r of receipts) {
      const base = { store: r.store, date: r.date ?? "2026-12-01", currency: r.currency ?? "HUF" };
      const live = await matchLines(r, ai);
      const lines = r.lines.map((l, i) => ({ ...l, match: live?.matches[i] ?? null }));
      const exact = buildReport({ ...base, lines }, prices, { dataDate: info.fileDate, equivalents: false });
      const equiv = buildReport({ ...base, lines }, prices, { dataDate: info.fileDate });
      tot.grocery += equiv.lines.length;
      tot.exact += exact.best?.lines ?? 0;
      tot.equiv += equiv.best?.lines ?? 0;
      if (exact.best) tot.withBestExact++;
      if (equiv.best) tot.withBestEquiv++;
      console.log(`  ${r.id}\n    exact EAN only: ${fmt(exact)}\n    equivalents:    ${fmt(equiv)}`);
      for (const it of equiv.best?.items ?? []) {
        if (it.kind === "equivalent") subs.push(`    ${r.id}: "${it.rawName}" -> ${it.name} (${equiv.best!.chain}), paid ${it.paid}, there ${it.cost}`);
      }
    }
    const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "n/a");
    console.log(
      `${name}: ${receipts.length} receipts, ${tot.grocery} grocery lines. Lines priced at the picked retailer: exact EAN only ${tot.exact} (${pct(tot.exact, tot.grocery)}), with equivalents ${tot.equiv} (${pct(tot.equiv, tot.grocery)}). Receipts with a comparison: ${tot.withBestExact} -> ${tot.withBestEquiv}.\n`,
    );
    if (cached && subs.length) console.log("  Substitutions made:\n" + subs.join("\n") + "\n");
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
