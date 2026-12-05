"use client";

import { buildIcs, downloadIcs, googleCalendarUrl, icsFileName, type CalendarItem } from "@/lib/calendar";
import { chainName } from "@/lib/chains";
import { fmtDate, itemName, type Dict, type Lang } from "@/lib/i18n";
import { itemKey, type Item } from "@/lib/spending";
import { guaranteeLabel } from "@/lib/warranty";
import { useT } from "./useT";

// The calendar event for one item's guarantee end, in the chosen language.
function toEvent(l: Item, t: Dict, lang: Lang): CalendarItem {
  const name = itemName(l, lang);
  const description = [
    l.store && l.date ? t.calendar.bought(chainName(l.store), fmtDate(l.date, lang)) : "",
    t.calendar.type(guaranteeLabel(l, lang)),
    t.calendar.keep,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    uid: l.receiptId != null && l.index != null ? itemKey(l.receiptId, l.index) : `${name}-${l.guaranteeEnds}`,
    title: t.calendar.event(name),
    ends: l.guaranteeEnds!,
    description,
    reminder: t.calendar.reminder(name),
  };
}

// "Add to calendar" for one item: an .ics download with reminders, and a
// Google Calendar link next to it.
export function AddToCalendar({ item }: { item: Item }) {
  const { t, lang } = useT();
  if (!item.guaranteeEnds) return null;
  const ev = toEvent(item, t, lang);
  const name = itemName(item, lang);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        onClick={() =>
          downloadIcs(icsFileName(t.calendar.file, name), buildIcs([ev]))
        }
        title={t.calendar.addTitle}
        className="rounded-full border border-emerald-600 px-3 py-1 font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
      >
        {t.calendar.add}
      </button>
      <a
        href={googleCalendarUrl(ev)}
        target="_blank"
        rel="noopener noreferrer"
        title={t.calendar.googleTitle}
        className="text-stone-500 underline hover:text-stone-800 dark:hover:text-stone-200"
      >
        {t.calendar.google}
      </a>
    </span>
  );
}

// One file with every running guarantee in a list.
export function AddAllToCalendar({ items, name }: { items: Item[]; name: string }) {
  const { t, lang } = useT();
  const running = items.filter((l) => l.guaranteeEnds);
  if (running.length === 0) return null;
  return (
    <button
      onClick={() =>
        downloadIcs(
          icsFileName(t.calendar.file, name),
          buildIcs(running.map((l) => toEvent(l, t, lang))),
        )
      }
      title={t.calendar.addAllTitle}
      className="shrink-0 rounded-full border border-emerald-600 px-3 py-1 text-sm font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
    >
      {t.calendar.addAll(running.length)}
    </button>
  );
}
