// Prints the barcode, SHA-256 and dHash of photos of the stage receipt, and
// whether the app would recognise each one (src/lib/stageReceipt.ts). The
// barcode is read here without the app's tilt retries, so a tilted photo can
// show "no barcode" here and still be recognised on the scan page.
// Run: npm run stage:hashes -- photo1.jpg [photo2.jpg ...]
// The dHash is computed in Chromium with the app's own code, so it matches
// what the browser computes on the scan page.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { chromium } from "playwright";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { isStageReceipt } from "../src/lib/stageReceipt.ts";

prepareZXingModule({
  overrides: { wasmBinary: readFileSync(path.join(import.meta.dirname, "../public/zxing_reader.wasm")).buffer as ArrayBuffer },
});

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: npm run stage:hashes -- photo.jpg [more photos]");
  process.exit(1);
}

const src = readFileSync(path.join(import.meta.dirname, "../src/lib/stageReceipt.ts"), "utf8")
  .replace(/^import .*$/gm, "")
  .replace(/^export /gm, "");
const js = ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent("<html><body></body></html>");
  await page.addScriptTag({ content: `${js}\nwindow.dHashOf = dHashOf;` });
  for (const f of files) {
    const bytes = readFileSync(f);
    const sha = createHash("sha256").update(bytes).digest("hex");
    const mime = /\.png$/i.test(f) ? "image/png" : "image/jpeg";
    const dhash = await page.evaluate(
      async ([b64, type]) => {
        const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        // @ts-expect-error added by the script tag above
        return (await window.dHashOf(new Blob([data], { type }))) as string | null;
      },
      [bytes.toString("base64"), mime],
    );
    const codes = (await readBarcodes(new Blob([bytes]), { tryHarder: true, maxNumberOfSymbols: 3 })).map((r) => r.text);
    const hit = isStageReceipt(null, null, undefined, codes) ? "recognised by its barcode"
      : isStageReceipt(sha, dhash) ? "recognised by its hashes"
      : "NOT recognised: retake it sharper, or add the hashes above";
    console.log(`${f}\n  barcode ${codes.join(", ") || "none read"}\n  sha256  ${sha}\n  dhash   ${dhash}\n  ${hit}`);
  }
} finally {
  await browser.close();
}
