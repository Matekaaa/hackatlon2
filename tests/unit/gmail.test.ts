// Idea #17: Gmail e-receipt import helpers.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  base64UrlToText,
  emailBodyText,
  fileStem,
  htmlToText,
  receiptQuery,
  senderName,
  toReceiptEmail,
  walkParts,
  type GmailMessage,
} from "../../src/lib/gmail.ts";

const b64u = (s: string) => Buffer.from(s, "utf8").toString("base64url");

const message: GmailMessage = {
  id: "m1",
  internalDate: String(Date.parse("2026-11-20T09:30:00Z")),
  snippet: "K&ouml;sz&ouml;nj&uuml;k a rendel&eacute;st, &Odblac;&#39;",
  payload: {
    mimeType: "multipart/mixed",
    headers: [
      { name: "Subject", value: "Rendelésed visszaigazolása #123" },
      { name: "From", value: '"eMAG Hungary" <noreply@emag.hu>' },
    ],
    parts: [
      {
        mimeType: "multipart/alternative",
        parts: [
          { mimeType: "text/plain", body: { data: b64u("Plain body") } },
          { mimeType: "text/html", body: { data: b64u("<p>Tétel</p><table><tr><td>Lenovo IdeaPad</td><td>199&nbsp;990 Ft</td></tr></table>") } },
        ],
      },
      { mimeType: "application/pdf", filename: "szamla.pdf", body: { attachmentId: "att1", size: 52000 } },
      { mimeType: "image/png", filename: "logo.png", body: { attachmentId: "att2", size: 900 } },
    ],
  },
};

test("search covers Hungarian and English receipts, skips promotions", () => {
  const q = receiptQuery(30);
  for (const w of ["számla", "nyugta", "rendelés", "receipt", "invoice", "filename:pdf", "newer_than:30d", "-category:promotions"]) {
    assert.ok(q.includes(w), w);
  }
  assert.ok(q.includes('"e-nyugta"'));
});

test("sender name from a From header", () => {
  assert.equal(senderName('"eMAG Hungary" <noreply@emag.hu>'), "eMAG Hungary");
  assert.equal(senderName("<shop@x.hu>"), "shop@x.hu");
  assert.equal(senderName("shop@x.hu"), "shop@x.hu");
});

test("walks the MIME tree: PDFs only, first html and text body", () => {
  const { pdfs, html, text } = walkParts(message.payload);
  assert.deepEqual(pdfs, [{ attachmentId: "att1", data: undefined, filename: "szamla.pdf", size: 52000 }]);
  assert.equal(base64UrlToText(text!), "Plain body");
  assert.match(base64UrlToText(html!), /Lenovo/);
});

test("PDF sent as octet-stream is still a PDF", () => {
  const { pdfs } = walkParts({ mimeType: "application/octet-stream", filename: "INVOICE.PDF", body: { attachmentId: "a" } });
  assert.equal(pdfs.length, 1);
});

test("an email for the picker", () => {
  const e = toReceiptEmail(message);
  assert.equal(e.subject, "Rendelésed visszaigazolása #123");
  assert.equal(e.from, "eMAG Hungary");
  assert.equal(e.date, "2026-11-20T09:30:00.000Z");
  assert.equal(e.snippet, "Köszönjük a rendelést, Ő'");
  assert.equal(e.pdfs.length, 1);
});

test("HTML order tables become readable text", () => {
  const t = htmlToText(
    "<html><head><style>p{}</style></head><body><h1>Order</h1><table><tr><td>Milk</td><td>499 Ft</td></tr><tr><td>Bread&amp;butter</td><td>1&#160;299 Ft</td></tr></table><br>Total: 1 798 Ft</body></html>",
  );
  assert.equal(t, "Order\nMilk\t499 Ft\nBread&butter\t1 299 Ft\n\nTotal: 1 798 Ft");
});

test("email text sent to the reader has the header and the HTML body", () => {
  const body = emailBodyText(toReceiptEmail(message));
  assert.match(body, /^From: eMAG Hungary\nDate: 2026-11-20T09:30:00.000Z\nSubject: Rendelésed/);
  assert.match(body, /Lenovo IdeaPad\t199 990 Ft/);
});

test("base64url with no padding and unicode", () => {
  assert.equal(base64UrlToText(b64u("árvíztűrő tükörfúrógép ✓")), "árvíztűrő tükörfúrógép ✓");
});

test("file names from subjects", () => {
  assert.equal(fileStem("Rendelésed visszaigazolása #123"), "Rendelesed-visszaigazolasa-123");
  assert.equal(fileStem("!!!"), "email");
});
