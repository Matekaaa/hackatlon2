// F6: how many receipt lines land in the right kind (consumable, durable,
// collectible)? Run: npm run eval:classify
// Sets: tests/fixtures/receipts/synthetic-*.json, sample.json and real/*.json
// (every line has a hand-set `expectedKind`), plus the app's sample receipts
// (src/lib/samples.ts) with the hand labels below.
// Modes, always labelled in the output:
// - "code rule + stored fields": src/lib/classify.ts on the fields stored with
//   each line (what the app does with a saved receipt).
// - "code rule only": the same with every Gemini field (kind, drink, vintage,
//   ageYears) removed, so only the category and the regex fallback work.
// - "live Gemini": only with GEMINI_API_KEY: each fixture PNG/JPG is read by
//   Gemini with the app's prompt, then the code rule runs on its answer.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { SCAN_MODEL, SCAN_THINKING } from "../src/lib/geminiModels.ts";
import { lineKind, type Kind, type KindLine } from "../src/lib/classify.ts";
import { samples, testSamples } from "../src/lib/samples.ts";

type Line = KindLine & { expectedKind?: Kind };
type Fixture = { id: string; date: string; currency?: string; lines: Line[]; image?: string; file?: string };

const DIR = path.join(process.cwd(), "tests", "fixtures", "receipts");

// Hand labels for the app samples, checked against the rule in the PRD:
// kept items are durable, the Tokaji (vintage 2015, bought 2023) and the
// 18-year whisky are collectibles, everything used up is consumable.
const SAMPLE_KINDS: Record<string, Kind> = {
  "LENOVO IDEAPAD 5 15": "durable",
  "TOKAJI ASZU 5P 2015 0,5L": "collectible",
  "JBL TUNE FEJHALLGATO": "durable",
  "SAMSUNG 65 QLED TV": "durable",
  "NIKE AIR MAX 90 42": "durable",
  "LEGO CITY 60380": "durable",
  "BOSCH SMS4HVI33E MOSOGATOGEP": "durable",
  "PHILIPS EP2231 KAVEGEP": "durable",
  "HDMI KABEL 2M": "durable",
  "ROCKRIDER E-ST 100 E-BIKE": "durable",
  "QUECHUA 2 FOS SATOR": "durable",
  "KALENJI FUTOCIPO 44": "durable",
  "KERÉKPÁRZÁR U": "durable",
  "OPTIKA SZEMUVEG KERET+LENCSE": "durable",
  "MICROLIFE DIGIT. LAZMERO": "durable",
  "SINGLE MALT WHISKY 18 EVES 0,7L": "collectible",
  "HASZNALT PHILIPS HAJSZARITO": "durable",
};

function load(): Record<string, Fixture[]> {
  const read = (f: string): Fixture => ({ ...JSON.parse(readFileSync(f, "utf8")), file: f });
  const files = existsSync(DIR) ? readdirSync(DIR) : [];
  const synth = files.filter((f) => /^synthetic-\d+\.json$/.test(f)).map((f) => read(path.join(DIR, f)));
  const realDir = path.join(DIR, "real");
  const real = existsSync(realDir)
    ? readdirSync(realDir).filter((f) => f.endsWith(".json")).map((f) => read(path.join(realDir, f)))
    : [];
  const sample = existsSync(path.join(DIR, "sample.json")) ? [read(path.join(DIR, "sample.json"))] : [];
  const app = [...samples, ...testSamples].map((s) => ({
    id: `app-${s.id}`,
    date: s.raw.date,
    currency: s.raw.currency,
    lines: s.raw.lines.map((l) => ({ ...l, expectedKind: SAMPLE_KINDS[l.rawName] ?? "consumable" })),
  }));
  return { synthetic: synth, "sample.json": sample, real, "app samples": app };
}

const strip = (l: Line): Line => {
  const rest = { ...l };
  delete rest.kind;
  delete rest.drink;
  delete rest.vintage;
  delete rest.ageYears;
  return rest;
};

function score(sets: Record<string, Fixture[]>, prep: (l: Line) => Line, title: string) {
  console.log(`\n== Mode: ${title} ==`);
  let all = 0;
  let allRight = 0;
  for (const [name, receipts] of Object.entries(sets)) {
    let n = 0;
    let right = 0;
    const misses: string[] = [];
    for (const r of receipts) {
      for (const l of r.lines) {
        if (!l.expectedKind) continue;
        n++;
        const got = lineKind(prep(l), { date: r.date, currency: r.currency ?? "HUF" });
        if (got.kind === l.expectedKind) right++;
        else misses.push(`${r.id}: ${l.rawName} -> ${got.kind} (${got.why}), expected ${l.expectedKind}`);
      }
    }
    all += n;
    allRight += right;
    const pct = n ? Math.round((right / n) * 1000) / 10 : 0;
    console.log(`${name.padEnd(14)} ${String(n).padStart(4)} lines, ${String(right).padStart(4)} right (${pct}%)`);
    for (const m of misses) console.log(`   miss  ${m}`);
  }
  console.log(`${"all".padEnd(14)} ${String(all).padStart(4)} lines, ${String(allRight).padStart(4)} right (${all ? Math.round((allRight / all) * 1000) / 10 : 0}%)`);
}

async function live(sets: Record<string, Fixture[]>) {
  const { GoogleGenAI } = await import("@google/genai");
  const { receiptJsonSchema, receiptPrompt } = await import("../src/lib/receipt.ts");
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const model = SCAN_MODEL;
  console.log(`\n== Mode: live Gemini (${model}) + code rule ==`);
  for (const [name, receipts] of Object.entries(sets)) {
    let n = 0;
    let right = 0;
    for (const r of receipts) {
      if (!r.file) continue;
      const base = r.file.replace(/\.json$/, "");
      const img = [".png", ".jpg"].map((e) => base + e).find(existsSync);
      if (!img) continue;
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [
          { inlineData: { mimeType: img.endsWith(".png") ? "image/png" : "image/jpeg", data: readFileSync(img).toString("base64") } },
          { text: receiptPrompt },
        ] }],
        config: { responseMimeType: "application/json", responseJsonSchema: receiptJsonSchema, temperature: 0, thinkingConfig: SCAN_THINKING },
      });
      const read = JSON.parse(res.text ?? "{}") as { lines?: Line[] };
      const pool = [...(read.lines ?? [])];
      for (const l of r.lines) {
        if (!l.expectedKind) continue;
        n++;
        const k = pool.findIndex((x) => x.rawName.replace(/\s+/g, "") === l.rawName.replace(/\s+/g, ""));
        if (k < 0) continue; // line not read: counts as a miss
        const [got] = pool.splice(k, 1);
        if (lineKind(got, { date: r.date, currency: r.currency ?? "HUF" }).kind === l.expectedKind) right++;
      }
    }
    if (n) console.log(`${name.padEnd(14)} ${String(n).padStart(4)} lines, ${String(right).padStart(4)} right`);
  }
}

const sets = load();
score(sets, (l) => l, "code rule + stored fields");
score(sets, strip, "code rule only (Gemini fields removed)");
if (process.env.GEMINI_API_KEY) await live(sets);
else console.log("\nNo GEMINI_API_KEY: only the code rule on stored fields was checked; the live Gemini read was skipped.");
