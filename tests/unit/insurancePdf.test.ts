// Idea #42: the insurance inventory PDF.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildInsurancePdf, insuranceFileName, pdfBytes, textWidth, wrap } from "../../src/lib/insurancePdf.ts";

const fonts = {
  regular: new Uint8Array(readFileSync("public/fonts/pdf-regular.ttf")),
  bold: new Uint8Array(readFileSync("public/fonts/pdf-bold.ttf")),
};
const latin1 = (b: Uint8Array) => Buffer.from(b).toString("latin1");

const doc = (rows: number) => ({
  title: "Vagyonleltár biztosításhoz",
  subtitle: "Tárgyak a lakásbiztosításhoz",
  createdLabel: "Készült",
  created: "2026. dec. 5.",
  countLabel: "Tételek",
  totalLabel: "Összérték",
  total: "1 000 000 Ft",
  columns: { name: "Termék", store: "Bolt", date: "Vásárlás", price: "Ár", guarantee: "Garancia lejár" },
  rows: Array.from({ length: rows }, (_, i) => ({
    name: `Kávéfőző ${i + 1}`,
    store: "MediaMarkt",
    date: "2025. márc. 14.",
    price: "99 990 Ft",
    guarantee: "2028. márc. 14.",
  })),
  note: "Az árak a blokkok szerint.",
  page: (n: number, of: number) => `${n}/${of}. oldal`,
  docTitle: "Vagyonleltár",
});

test("ő and ű get their own codes; other letters lose only the accent", () => {
  assert.equal(pdfBytes("őűŐŰ"), "\x8d\x90\x81\x8f");
  assert.equal(pdfBytes("áé€–"), "áé\x80\x96");
  assert.equal(pdfBytes("ščř"), "scr");
  assert.equal(pdfBytes("1 000"), "1 000");
  assert.equal(pdfBytes("中"), "?");
});

test("long names wrap and are cut with …", () => {
  const lines = wrap("Lenovo IdeaPad 5 15 laptop ezüst 16 GB RAM 512 GB SSD nagyon hosszú név", 100, 9, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith("…"));
  for (const l of lines) assert.ok(textWidth(l, 9) <= 100);
  assert.deepEqual(wrap("TV", 100, 9, 2), ["TV"]);
});

test("a valid PDF: fonts embedded, offsets right, one page per ~30 rows", () => {
  const pdf = latin1(buildInsurancePdf(doc(3), fonts));
  assert.match(pdf, /^%PDF-1\.4\n/);
  assert.match(pdf, /%%EOF\n$/);
  assert.match(pdf, /\/FontFile2 \d+ 0 R/);
  assert.match(pdf, /\/Count 1 >>/);
  // Every xref entry points at its "n 0 obj".
  const start = Number(/startxref\n(\d+)/.exec(pdf)![1]);
  const entries = pdf.slice(start).split("\n").slice(3).filter((l) => / n $/.test(l));
  entries.forEach((e, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj`, Number(e.slice(0, 10)))));
  // Title and text are there, ő as code 141.
  assert.ok(pdf.includes("(K\xe1v\xe9f\x8dz\x8d 1) Tj"));
  assert.ok(pdf.includes("(1/1. oldal) Tj"));

  const long = latin1(buildInsurancePdf(doc(70), fonts));
  assert.match(long, /\/Count [3-4] >>/);
  assert.ok(long.includes("(70) Tj"));
});

test("file name has the date", () => {
  assert.equal(insuranceFileName("biztositasi-leltar", "2026-12-05"), "biztositasi-leltar-2026-12-05.pdf");
});
