// Loads the Árfigyelő daily price table into data/arfigyelo.db (PRD "Data
// sources"). Run: npm run data:arfigyelo [-- <local .xlsx>] [--date YYYY-MM-DD]
// Without a path it downloads the daily file. Re-running replaces the data.
// Set ARFIGYELO_DB_PATH to write somewhere else.
// --if-stale: do nothing when the table was loaded less than a day ago.
// --soft: on failure, warn and exit 0 (used before `npm run dev`/`start`/
//   `build`, so a missing network never stops the app; the old table, if
//   any, stays). On Vercel, `prebuild` puts the table into the deployment
//   and the server falls back to downloading it at run time (products.ts).
// The parsing lives in src/lib/match/load.ts.

import { statSync } from "node:fs";
import path from "node:path";
import { URL_DAILY, buildTable, downloadDaily, loadedAt } from "../src/lib/match/load.ts";

const args = process.argv.slice(2);
const dateArg = args.includes("--date") ? args[args.indexOf("--date") + 1] : null;
const fileArg = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--date") ?? null;
const ifStale = args.includes("--if-stale");
const soft = args.includes("--soft");
const DAY_MS = 24 * 60 * 60 * 1000;
// Not arfigyeloDbPath(): on a Vercel build that points at /tmp, and the build
// must write into the project so the file ships with the deployment.
const out =
  process.env.ARFIGYELO_DB_PATH || path.join(process.cwd(), "data", "arfigyelo.db");

async function main() {
  if (ifStale && !fileArg) {
    const at = loadedAt(out);
    if (at && Date.now() - at.getTime() < DAY_MS) {
      console.log(`Árfigyelő table is fresh (loaded ${at.toISOString()}).`);
      return;
    }
  }
  let input: string | Buffer;
  let date: string;
  if (fileArg) {
    input = fileArg;
    date = dateArg ?? statSync(fileArg).mtime.toISOString().slice(0, 10);
  } else {
    console.log(`Downloading ${URL_DAILY}`);
    const d = await downloadDaily();
    input = d.data;
    date = dateArg ?? d.date;
  }
  const source = fileArg ? path.basename(fileArg) : URL_DAILY;
  const r = await buildTable(input, out, { date, source, verbose: true });

  console.log(`\nLoaded ${r.rows} rows, ${r.eans} products (EAN), file date ${date}, into ${out}`);
  console.log(r.chains.map((c) => `  ${c.chain}: ${c.n}`).join("\n"));
  console.log("\nFirst rows as read:");
  r.sample.forEach((row) => console.log("  " + JSON.stringify(row)));
}

main().catch((e) => {
  const msg = e instanceof Error ? e.message : String(e);
  if (soft) {
    console.warn(`Árfigyelő refresh skipped: ${msg}. ${loadedAt(out) ? "Keeping the table already loaded." : "Matching stays off until it loads."}`);
    process.exit(0);
  }
  console.error(msg);
  process.exit(1);
});
