// How much of a real basket can the savings report (F5) cover?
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
import { matchable, matchLines } from "../src/lib/match/match.ts";
import { dataInfo } from "../src/lib/match/products.ts";
import type { LineMatch } from "../src/lib/match/types.ts";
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
  ? { client: new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }), model: process.env.GEMINI_MODEL || "gemini-3.5-flash" }
  : null;

const noMatch = (ean: string | null): LineMatch => ({
  ean, confidence: ean ? 1 : 0, method: "fuzzy", storeTracked: true, candidates: [],
});

async function main() {
  const info = dataInfo();
  const prices = tablePrices();
  if (!info || !prices) throw new Error("No Árfigyelő table. Run npm run data:arfigyelo.");
  console.log(
    `Árfigyelő data ${info.fileDate}, ${info.rows} rows${usedFixtureTable ? " (small test slice, tests/fixtures/arfigyelo-e2e.xlsx)" : ""}. Live matcher rerank: ${ai ? "AI" : "fuzzy (no GEMINI_API_KEY)"}\n`,
  );
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "n/a");
  for (const [name, receipts] of Object.entries(sets)) {
    const tot = { perfect: { g: 0, c: 0, o: 0 }, live: { g: 0, c: 0, o: 0 } };
    for (const r of receipts) {
      const base = { store: r.store, date: r.date ?? "2026-12-01", currency: r.currency ?? "HUF" };
      const perfect = buildReport(
        {
          ...base,
          lines: r.lines.map((l) => {
            const want = Array.isArray(l.expectedEan) ? l.expectedEan[0] : l.expectedEan;
            const match = want && want !== "TODO" && want !== "NONE" ? noMatch(want) : want === "NONE" && matchable(l) ? noMatch(null) : null;
            return { ...l, match };
          }),
        },
        prices,
        { dataDate: info.fileDate },
      );
      const live = await matchLines(r, ai);
      const liveReport = buildReport(
        { ...base, lines: r.lines.map((l, i) => ({ ...l, match: live?.matches[i] ?? null })) },
        prices,
        { dataDate: info.fileDate },
      );
      const add = (k: "perfect" | "live", x: SavingsReport) => {
        tot[k].g += x.grocery;
        tot[k].c += x.compared;
        tot[k].o += x.overpaid;
      };
      add("perfect", perfect);
      add("live", liveReport);
      console.log(
        `  ${r.id}: grocery ${perfect.grocery}/${liveReport.grocery}, compared ${perfect.compared}/${liveReport.compared}, overpaid ${perfect.overpaid}/${liveReport.overpaid} Ft, swaps ${perfect.swapSaving}/${liveReport.swapSaving} Ft (perfect/live)`,
      );
    }
    console.log(
      `${name}: ${receipts.length} receipts. Comparable grocery lines: perfect matching ${tot.perfect.c}/${tot.perfect.g} (${pct(tot.perfect.c, tot.perfect.g)}), live matcher ${tot.live.c}/${tot.live.g} (${pct(tot.live.c, tot.live.g)}). Overpaid total: ${tot.perfect.o} / ${tot.live.o} Ft.\n`,
    );
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
