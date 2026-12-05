// Product recall watcher: Safety Gate XML parsing and the no-AI matching rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeLanguages, parseReportList, parseWeeklyReport } from "../../src/lib/recalls/parse.ts";
import { barcodes, findRecalls, matchAlert, modelCodes } from "../../src/lib/recalls/match.ts";
import { snapshotAlerts } from "../../src/lib/recalls/snapshot.ts";
import type { RecallAlert } from "../../src/lib/recalls/types.ts";

// Same shape as the real weekly report (values in CDATA, nil elements).
const alertXml = (category: string, product: string) => `
  <notifications xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:type="x">
    <order>17</order>
    <caseNumber><![CDATA[SR/03510/26]]></caseNumber>
    <publicationDate><![CDATA[30-11-2026]]></publicationDate>
    <reference><![CDATA[https://ec.europa.eu/safety-gate-alerts/screen/webReport/alertDetail/10119787]]></reference>
    <category><![CDATA[${category}]]></category>
    <product><![CDATA[${product}]]></product>
    <brand><![CDATA[KUMTEL]]></brand>
    <name><![CDATA[3IN1 ELECTRIC FAN 18" pure&amp;amp;simple]]></name>
    <type_numberOfModel><![CDATA[KTF - 310]]></type_numberOfModel>
    <batchNumber xsi:nil="true"></batchNumber>
    <barcode><![CDATA[8694740429553]]></barcode>
    <riskType><![CDATA[Electric shock]]></riskType>
    <danger><![CDATA[Not insulated.]]></danger>
    <measures><![CDATA[Type of operator: ImporterCategory of measure(s): Ban]]></measures>
    <level><![CDATA[Serious risk]]></level>
    <pictures><picture><![CDATA[https://ec.europa.eu/safety-gate-alerts/public/api/notification/image/11246153]]></picture></pictures>
  </notifications>`;
const report = (body: string) => `<Safety-Gate><report_week>48</report_week>${body}</Safety-Gate>`;

test("a weekly report is parsed, both languages joined", () => {
  const en = parseWeeklyReport(report(alertXml("Electrical appliances", "Standing fan")));
  const hu = parseWeeklyReport(report(alertXml("Elektromos készülékek", "Álló ventilátor")));
  const [a] = mergeLanguages(en, hu);
  assert.equal(a.id, "SR/03510/26");
  assert.equal(a.date, "2026-11-30");
  assert.equal(a.name, '3IN1 ELECTRIC FAN 18" pure&simple');
  assert.equal(a.batch, "");
  assert.equal(a.en.product, "Standing fan");
  assert.equal(a.hu.product, "Álló ventilátor");
  assert.equal(a.en.measures, "Type of operator: Importer. Category of measure(s): Ban");
  assert.match(a.image!, /image\/11246153$/);
});

test("the report list is read newest first, with the &amp; in URLs decoded", () => {
  const item = (y: number, w: number, id: number) =>
    `<weeklyReport><reference>Report-${y}-${w}</reference><year>${y}</year><week>${w}</week>` +
    `<URL>https://ec.europa.eu/x/detail/xml/${id}?language=en&amp;search=WEB_REPORT%7C:%7C${id},</URL></weeklyReport>`;
  const list = parseReportList(`<Safety-Gate>${item(2026, 47, 1)}${item(2026, 48, 2)}${item(2025, 52, 0)}</Safety-Gate>`);
  assert.deepEqual(list.map((r) => r.week), [48, 47, 52]);
  assert.equal(list[0].url, "https://ec.europa.eu/x/detail/xml/2?language=en&search=WEB_REPORT%7C:%7C2,");
});

test("run-together barcodes and model numbers are split", () => {
  assert.deepEqual(barcodes("80536340161788053634016185"), ["8053634016178", "8053634016185"]);
  assert.deepEqual(barcodes("Unknown"), []);
  assert.deepEqual(modelCodes("KTF - 310"), ["ktf310"]);
  assert.deepEqual(modelCodes("blau"), []);
});

const [nivea] = snapshotAlerts;
const fan = mergeLanguages(parseWeeklyReport(report(alertXml("x", "Standing fan"))), [])[0];
const item = (names: string[], ean?: string) => ({ key: "r#0", names, ean });

test("the demo face cream matches by brand and name", () => {
  const hit = item(["Nivea Anti Wrinkle day cream pure & natural 50 ml", "NIVEA ANTI WRINKLE NAPPALI KREM 50ML"]);
  assert.equal(matchAlert(hit, nivea), "name");
});

test("a brand alone is not a match", () => {
  assert.equal(matchAlert(item(["Nivea Creme 150 ml", "NIVEA KREM 150ML"]), nivea), null);
  assert.equal(matchAlert(item(["Nivea Men shower gel"]), nivea), null);
});

test("model number and barcode matches", () => {
  assert.equal(matchAlert(item(["Kumtel KTF-310 álló ventilátor"]), fan), "model");
  assert.equal(matchAlert(item(["Kumtel KTF-400 ventilátor"]), fan), null);
  assert.equal(matchAlert(item(["Some fan"], "8694740429553"), fan), "barcode");
  assert.equal(matchAlert(item(["Kumtelx KTF310"]), fan), null); // brand must be a whole word
});

test("findRecalls lists every hit", () => {
  const alerts: RecallAlert[] = [nivea, fan];
  const hits = findRecalls(
    [
      { key: "a#0", names: ["Kumtel KTF 310 fan"] },
      { key: "a#1", names: ["Milk 1 l"] },
    ],
    alerts,
  );
  assert.deepEqual(hits.map((h) => [h.key, h.alert.id, h.reason]), [["a#0", "SR/03510/26", "model"]]);
});
