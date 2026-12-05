// Insurance inventory as a PDF (idea #42).
//
// The user ticks items in the library and gets one PDF to hand to a home
// insurer: name, store, purchase date, price and guarantee end of each item,
// the total value and the day the list was made. It is built here in the
// browser, without a server, AI or a PDF library.
//
// The text is set in Inter, cut down to about 200 letters (public/fonts,
// made by scripts/make-pdf-fonts.py, 25 kB each) and embedded in the file,
// so every reader shows the same letters. The built-in PDF fonts can't be
// used: Chrome's reader has no ő or ű in them. Each letter is one byte, in
// the usual PDF character set (WinAnsi: á, é, í, ó, ö, ú, ü, €), with four
// unused codes renamed to ő, ű, Ő and Ű (an /Encoding with /Differences).
// Any other letter loses its accent (ł → l), and the rest becomes "?".

import { BOLD, REGULAR } from "./pdfFontWidths.ts";

export type PdfFonts = { regular: Uint8Array; bold: Uint8Array };

export type InsuranceRow = {
  name: string;
  store: string;
  date: string; // already formatted for the language
  price: string; // already formatted money
  guarantee: string; // end date, or "–"
  expired?: boolean; // the guarantee has ended: shown in grey
};

export type InsuranceDoc = {
  title: string;
  subtitle: string; // e.g. "For the home insurance"
  createdLabel: string; // "Created"
  created: string; // formatted date the list was made
  countLabel: string; // "Items"
  totalLabel: string; // "Total value"
  total: string; // formatted total
  columns: { name: string; store: string; date: string; price: string; guarantee: string };
  rows: InsuranceRow[];
  note: string; // small print under the table
  page: (n: number, of: number) => string; // "Page 1 of 2"
  docTitle: string; // shown in the PDF reader's title bar
};

// ---- Text: from JavaScript strings to the font's one-byte codes ----

// Codes 129, 141, 143 and 144 are empty in WinAnsi; they become ő, ű, Ő, Ű.
const EXTRA: Record<string, number> = { "Ő": 129, "ő": 141, "Ű": 143, "ű": 144 };
const DIFFERENCES = "[129 /Ohungarumlaut 141 /ohungarumlaut 143 /Uhungarumlaut 144 /uhungarumlaut]";
// Characters above 255 that WinAnsi has at 128–159.
const WIN: Record<string, number> = {
  "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148,
  "•": 149, "–": 150, "—": 151, "™": 153,
};

// One byte per character, as a "binary string" (each char code 0–255).
export function pdfBytes(text: string): string {
  let out = "";
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (EXTRA[ch] != null) out += String.fromCharCode(EXTRA[ch]);
    else if (WIN[ch] != null) out += String.fromCharCode(WIN[ch]);
    else if (c === 0x202f || c === 0x2009 || c === 0x2007) out += " "; // thin spaces in numbers
    else if (c === 0x2212) out += "-"; // minus sign
    else if ((c >= 32 && c < 127) || (c >= 0xa0 && c <= 0xff)) out += ch;
    else if (c === 9 || c === 10 || c === 13) out += " ";
    else {
      const plain = ch.normalize("NFD").replace(/\p{M}/gu, "");
      out += plain.length === 1 && plain.charCodeAt(0) < 127 ? plain : "?";
    }
  }
  return out;
}

// Which letter each one-byte code stands for (32–255).
const DECODE: Record<number, string> = {};
for (let c = 32; c < 127; c++) DECODE[c] = String.fromCharCode(c);
for (let c = 0xa0; c <= 0xff; c++) DECODE[c] = String.fromCharCode(c);
for (const [ch, c] of Object.entries({ ...WIN, ...EXTRA })) DECODE[c] = ch;

const widthOf = (ch: string, bold: boolean) => {
  const table = bold ? BOLD : REGULAR;
  return table[ch] ?? table[ch.normalize("NFD")[0]] ?? 600;
};

export function textWidth(text: string, size: number, bold = false) {
  let w = 0;
  for (const ch of text) w += widthOf(ch, bold);
  return (w * size) / 1000;
}

// Splits text into at most `max` lines that fit `width`; the last one ends
// in "…" if it had to be cut.
export function wrap(text: string, width: number, size: number, max: number, bold = false) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (let i = 0; i < words.length; i++) {
    const next = cur ? `${cur} ${words[i]}` : words[i];
    if (textWidth(next, size, bold) <= width) {
      cur = next;
      continue;
    }
    if (cur) lines.push(cur);
    cur = words[i];
    if (lines.length === max) {
      cur = "";
      lines[max - 1] = ellipsis(`${lines[max - 1]} ${words.slice(i).join(" ")}`, width, size, bold);
      break;
    }
  }
  if (cur) lines.push(cur);
  // A single word longer than the column.
  return lines.slice(0, max).map((l) => (textWidth(l, size, bold) > width ? ellipsis(l, width, size, bold) : l));
}

function ellipsis(text: string, width: number, size: number, bold: boolean) {
  let t = text;
  while (t.length > 0 && textWidth(`${t}…`, size, bold) > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

// ---- Layout ----

const PAGE_W = 595.28; // A4 in points
const PAGE_H = 841.89;
const MARGIN = 42;
const SIZE = 9; // table text
const LINE = 11.5;
const PAD = 5;
const COLS = [
  { key: "n", w: 20, right: true },
  { key: "name", w: 148 },
  { key: "store", w: 84 },
  { key: "date", w: 82 },
  { key: "price", w: 80, right: true },
  { key: "guarantee", w: 101 },
] as const;

type Ink = { gray?: number };

class Page {
  ops: string[] = [];
  text(x: number, y: number, s: string, size: number, bold = false, ink: Ink = {}) {
    const g = ink.gray ?? 0.1;
    this.ops.push(
      `BT ${g.toFixed(2)} g /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${escape(pdfBytes(s))}) Tj ET`,
    );
  }
  rect(x: number, y: number, w: number, h: number, gray: number) {
    this.ops.push(`${gray.toFixed(2)} g ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }
  line(x1: number, y1: number, x2: number, y2: number, gray = 0.8, width = 0.5) {
    this.ops.push(`${gray.toFixed(2)} G ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }
}

const escape = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);

// The whole document, as the bytes of a .pdf file.
export function buildInsurancePdf(doc: InsuranceDoc, fonts: PdfFonts): Uint8Array {
  const pages: Page[] = [];
  let page = new Page();
  pages.push(page);
  let y = PAGE_H - MARGIN;
  const right = PAGE_W - MARGIN;

  // Header: title, who it is for, then the three facts.
  y -= 18;
  page.text(MARGIN, y, doc.title, 18, true);
  y -= 19;
  page.text(MARGIN, y, doc.subtitle, 10, false, { gray: 0.4 });
  y -= 34;
  const facts: [string, string][] = [
    [doc.createdLabel, doc.created],
    [doc.countLabel, String(doc.rows.length)],
    [doc.totalLabel, doc.total],
  ];
  const boxW = (right - MARGIN - 16) / 3;
  facts.forEach(([label, value], i) => {
    const x = MARGIN + i * (boxW + 8);
    page.rect(x, y - 14, boxW, 36, 0.95);
    page.text(x + 8, y + 10, label, 8, false, { gray: 0.45 });
    page.text(x + 8, y - 6, value, 13, true);
  });
  y -= 40;

  const header = () => {
    page.rect(MARGIN, y - 6, right - MARGIN, LINE + 8, 0.2);
    let x = MARGIN;
    const names: Record<string, string> = { n: "#", ...doc.columns };
    for (const c of COLS) {
      const label = wrap(names[c.key], c.w - 2 * PAD, 8, 1, true)[0] ?? "";
      const tx = "right" in c ? x + c.w - PAD - textWidth(label, 8, true) : x + PAD;
      page.text(tx, y, label, 8, true, { gray: 1 });
      x += c.w;
    }
    y -= LINE + 8;
  };
  header();

  const bottom = MARGIN + 40;
  doc.rows.forEach((r, i) => {
    const cells: Record<string, string[]> = {
      n: [String(i + 1)],
      name: wrap(r.name, COLS[1].w - 2 * PAD, SIZE, 3, true),
      store: wrap(r.store, COLS[2].w - 2 * PAD, SIZE, 2),
      date: wrap(r.date, COLS[3].w - 2 * PAD, SIZE, 2),
      price: [r.price],
      guarantee: wrap(r.guarantee, COLS[5].w - 2 * PAD, SIZE, 2),
    };
    const lines = Math.max(...Object.values(cells).map((l) => l.length));
    const h = lines * LINE + 6;
    if (y - h < bottom) {
      page = new Page();
      pages.push(page);
      y = PAGE_H - MARGIN - 10;
      header();
    }
    if (i % 2 === 1) page.rect(MARGIN, y - h + LINE - 2, right - MARGIN, h, 0.965);
    let x = MARGIN;
    for (const c of COLS) {
      cells[c.key].forEach((l, k) => {
        const bold = c.key === "name";
        const size = SIZE;
        const tx = "right" in c ? x + c.w - PAD - textWidth(l, size, bold) : x + PAD;
        const gray = c.key === "n" || (c.key === "guarantee" && r.expired) ? 0.5 : 0.1;
        page.text(tx, y - k * LINE, l, size, bold, { gray });
      });
      x += c.w;
    }
    y -= h;
  });

  // The total under the price column, then the small print.
  if (y - 60 < bottom) {
    page = new Page();
    pages.push(page);
    y = PAGE_H - MARGIN - 10;
  }
  page.line(MARGIN, y + LINE - 4, right, y + LINE - 4, 0.3, 0.8);
  y -= 6;
  const priceRight = MARGIN + COLS.slice(0, 5).reduce((s, c) => s + c.w, 0) - PAD;
  page.text(MARGIN + PAD, y, doc.totalLabel, 10, true);
  page.text(priceRight - textWidth(doc.total, 10, true), y, doc.total, 10, true);
  y -= 24;
  for (const l of wrap(doc.note, right - MARGIN, 8, 6)) {
    page.text(MARGIN, y, l, 8, false, { gray: 0.45 });
    y -= 10.5;
  }

  pages.forEach((p, i) => {
    p.line(MARGIN, MARGIN + 6, right, MARGIN + 6, 0.85);
    p.text(MARGIN, MARGIN - 6, `AfterBuy · ${doc.title}`, 7.5, false, { gray: 0.5 });
    const label = doc.page(i + 1, pages.length);
    p.text(right - textWidth(label, 7.5), MARGIN - 6, label, 7.5, false, { gray: 0.5 });
  });

  return writePdf(pages, doc.docTitle, fonts);
}

// ---- File: objects, cross-reference table, trailer ----

function writePdf(pages: Page[], title: string, fonts: PdfFonts): Uint8Array {
  const objs: string[] = [];
  const add = (body: string) => objs.push(body); // returns the new object's number
  const font = (name: string, file: Uint8Array, bold: boolean) => {
    const data = binary(file);
    const fileObj = add(`<< /Length ${data.length} /Length1 ${data.length} >>\nstream\n${data}\nendstream`);
    // Bounding box and heights of Inter, in 1/1000 em.
    const desc = add(
      `<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [-750 -270 2100 1000] /ItalicAngle 0 /Ascent 969 /Descent -242 /CapHeight 727 /XHeight 545 /StemV ${bold ? 140 : 80} /FontFile2 ${fileObj} 0 R >>`,
    );
    const widths: number[] = [];
    for (let c = 32; c <= 255; c++) widths.push(DECODE[c] != null ? widthOf(DECODE[c], bold) : 0);
    return `<< /Type /Font /Subtype /TrueType /BaseFont /${name} /FirstChar 32 /LastChar 255 /Widths [${widths.join(" ")}] /FontDescriptor ${desc} 0 R /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences ${DIFFERENCES} >> >>`;
  };
  add("<< /Type /Catalog /Pages 2 0 R >>"); // 1
  add(""); // 2, pages: filled in below
  add(""); // 3, regular font
  add(""); // 4, bold font
  add(`<< /Title ${utf16(title)} /Producer (AfterBuy) >>`); // 5
  objs[2] = font("AFTBYR+Inter-Regular", fonts.regular, false);
  objs[3] = font("AFTBYB+Inter-Bold", fonts.bold, true);
  const kids: number[] = [];
  for (const p of pages) {
    const stream = p.ops.join("\n");
    add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const content = objs.length;
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R >>`,
    );
    kids.push(objs.length);
  }
  objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let out = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  objs.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

// Bytes as a one-char-per-byte string, in chunks (a big spread overflows).
function binary(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return s;
}

// A text string any reader shows with every letter (UTF-16BE with a BOM).
function utf16(s: string) {
  let hex = "FEFF";
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
}

// "insurance-inventory-2026-12-05.pdf"
export const insuranceFileName = (base: string, isoDate: string) => `${base}-${isoDate}.pdf`;

// Starts the download in the browser.
export function downloadPdf(fileName: string, bytes: Uint8Array) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
