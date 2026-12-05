// Idea #71: guarantee end dates as .ics calendar events.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs, googleCalendarUrl, icsEscape, icsFileName, icsFold } from "../../src/lib/calendar.ts";

const now = new Date("2026-12-05T10:00:00Z");

test("all-day event on the end date, with two reminders", () => {
  const ics = buildIcs(
    [{ uid: "r1#0", title: "Lejár a garancia: TV", ends: "2028-12-31", description: "a, b; c\nd" }],
    now,
  );
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20281231\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20290101\r\n/);
  assert.match(ics, /DTSTAMP:20261205T100000Z\r\n/);
  assert.ok(ics.includes(String.raw`DESCRIPTION:a\, b\; c\nd` + "\r\n"));
  assert.equal(ics.match(/BEGIN:VALARM/g)?.length, 2);
  assert.match(ics, /TRIGGER:-P30D/);
  assert.match(ics, /TRIGGER:-P7D/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});

test("one event per item", () => {
  const ics = buildIcs(
    [
      { uid: "a", title: "A", ends: "2027-01-01" },
      { uid: "b", title: "B", ends: "2027-02-01" },
    ],
    now,
  );
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
});

test("long lines fold at 75 bytes without splitting accents", () => {
  const line = "SUMMARY:" + "árvíztűrő tükörfúrógép ".repeat(6);
  const folded = icsFold(line);
  const enc = new TextEncoder();
  for (const part of folded.split("\r\n")) assert.ok(enc.encode(part).length <= 75);
  assert.equal(folded.replaceAll("\r\n ", ""), line);
});

test("escaping, file name, Google link", () => {
  assert.equal(icsEscape("a\\b"), "a\\\\b");
  assert.equal(icsFileName("garancia", "Samsung TV 55\" (QLED)"), "garancia-samsung-tv-55-qled.ics");
  assert.equal(icsFileName("garancia", "Mosógép"), "garancia-mosogep.ics");
  const u = new URL(googleCalendarUrl({ uid: "x", title: "T", ends: "2027-03-31" }));
  assert.equal(u.searchParams.get("dates"), "20270331/20270401");
});
