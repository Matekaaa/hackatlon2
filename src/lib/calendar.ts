// Guarantee end dates as calendar events (idea #71).
//
// An .ics file (iCalendar, RFC 5545) opens in every calendar app: on an
// iPhone Safari shows "Add to Calendar", on Android and desktop the file is
// downloaded and opened by Google Calendar, Outlook or Apple Calendar. Each
// event is an all-day event on the day the guarantee ends, with two
// reminders: a month and a week before, so there is time to make a claim.
//
// Google Calendar also takes a plain link, which is offered next to it. That
// link cannot carry reminders, so the .ics file is the main button.

export type CalendarItem = {
  uid: string; // stable id, so importing the same item twice updates it
  title: string;
  ends: string; // YYYY-MM-DD, the last day of the guarantee
  description?: string;
  reminder?: string; // alarm text; defaults to the title
};

// Reminder offsets before the end date, as iCalendar durations.
export const REMINDERS = ["-P30D", "-P7D"];

// Text values must escape backslashes, commas, semicolons and line breaks.
export function icsEscape(text: string) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// Lines longer than 75 bytes are folded: a line break, then one space.
// Never split a UTF-8 character (Hungarian accents take two bytes).
export function icsFold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + n > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const day = (iso: string) => iso.replaceAll("-", "");

function nextDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function stamp(now: Date) {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
}

// One VCALENDAR with one VEVENT per item.
export function buildIcs(items: CalendarItem[], now: Date = new Date()) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Receipt Saver//Guarantees//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const it of items) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${it.uid.replace(/[^A-Za-z0-9.#-]+/g, "-")}@receipt-saver`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${day(it.ends)}`,
      `DTEND;VALUE=DATE:${day(nextDay(it.ends))}`,
      `SUMMARY:${icsEscape(it.title)}`,
    );
    if (it.description) lines.push(`DESCRIPTION:${icsEscape(it.description)}`);
    lines.push("TRANSP:TRANSPARENT"); // does not block the day as busy
    for (const trigger of REMINDERS)
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${icsEscape(it.reminder || it.title)}`,
        `TRIGGER:${trigger}`,
        "END:VALARM",
      );
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

// A Google Calendar "add event" link for one all-day event (no reminders).
export function googleCalendarUrl(it: CalendarItem) {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: it.title,
    dates: `${day(it.ends)}/${day(nextDay(it.ends))}`,
  });
  if (it.description) p.set("details", it.description);
  return `https://calendar.google.com/calendar/render?${p}`;
}

// Safe file name from a product name, e.g. "garancia-samsung-tv.ics".
export function icsFileName(prefix: string, name: string) {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${prefix}${slug ? `-${slug}` : ""}.ics`;
}

// Starts the download in the browser. On iOS this opens the calendar sheet.
export function downloadIcs(fileName: string, ics: string) {
  const url = URL.createObjectURL(
    new Blob([ics], { type: "text/calendar;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
