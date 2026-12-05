// Reads the EU Safety Gate weekly report XML (one <notifications> element per
// alert, values in CDATA). Plain string rules, no XML library needed.

import type { AlertText, RecallAlert } from "./types.ts";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function decode(s: string): string {
  let out = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  // Some values are escaped twice ("pure&amp;amp;natural").
  for (let i = 0; i < 3 && /&(amp|lt|gt|quot|apos|#\d+);/.test(out); i++) {
    out = out.replace(/&(amp|lt|gt|quot|apos);|&#(\d+);/g, (_, name, num) =>
      num ? String.fromCharCode(+num) : ENTITIES[name],
    );
  }
  return out.replace(/\s+/g, " ").trim();
}

export function tag(xml: string, name: string): string {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? decode(m[1]) : "";
}

const nil = (s: string) => (/^(unknown|n\/a|-|none|ismeretlen)$/i.test(s) ? "" : s);

// "Type of operator: RetailerCategory of measure(s): ..." -> "...: Retailer. Category ..."
const splitRuns = (s: string) => s.replace(/(\p{Ll})(\p{Lu})/gu, "$1. $2");

// "02-12-2026" -> "2026-12-02"
const isoDate = (s: string) => {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : s;
};

type Parsed = Omit<RecallAlert, "en" | "hu"> & { text: AlertText };

export function parseWeeklyReport(xml: string): Parsed[] {
  const blocks = xml.match(/<notifications[\s>][\s\S]*?<\/notifications>/g) ?? [];
  return blocks
    .map((b) => ({
      id: tag(b, "caseNumber"),
      date: isoDate(tag(b, "publicationDate")),
      url: tag(b, "reference"),
      brand: nil(tag(b, "brand")),
      name: nil(tag(b, "name")),
      model: nil(tag(b, "type_numberOfModel")),
      barcode: nil(tag(b, "barcode")),
      batch: nil(tag(b, "batchNumber")),
      image: tag(b, "picture") || undefined,
      text: {
        category: tag(b, "category"),
        product: tag(b, "product"),
        risk: tag(b, "riskType"),
        level: tag(b, "level"),
        danger: tag(b, "danger"),
        measures: splitRuns(tag(b, "measures")),
      },
    }))
    .filter((a) => a.id && a.url.startsWith("https://"));
}

// Joins the English and Hungarian reports of the same week by case number.
export function mergeLanguages(en: Parsed[], hu: Parsed[]): RecallAlert[] {
  const huById = new Map(hu.map((a) => [a.id, a.text]));
  return en.map(({ text, ...a }) => ({ ...a, en: text, hu: huById.get(a.id) ?? text }));
}

export type ReportRef = { reference: string; year: number; week: number; url: string };

// The list of all weekly reports, newest first.
export function parseReportList(xml: string): ReportRef[] {
  const blocks = xml.match(/<weeklyReport>[\s\S]*?<\/weeklyReport>/g) ?? [];
  return blocks
    .map((b) => ({
      reference: tag(b, "reference"),
      year: +tag(b, "year"),
      week: +tag(b, "week"),
      url: tag(b, "URL"),
    }))
    .filter((r) => r.url.startsWith("https://"))
    .sort((a, b) => b.year - a.year || b.week - a.week);
}
