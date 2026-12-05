// Downloads the EU Safety Gate weekly reports (English + Hungarian XML, the
// last RECALL_WEEKS weeks), at most once a day, and keeps them in memory and in
// data/recalls.json (/tmp on Vercel). Falls back to the last good copy, then to
// the built-in snapshot. Server only.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { mergeLanguages, parseReportList, parseWeeklyReport } from "./parse.ts";
import { snapshotAlerts } from "./snapshot.ts";
import type { RecallAlert, RecallInfo } from "./types.ts";

const LIST_URL = "https://ec.europa.eu/safety-gate-alerts/api/download/weeklyReport/list/xml/en";
export const TTL_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 60 * 60 * 1000; // after a failed download
const WEEKS = Math.max(1, Math.min(52, Number(process.env.RECALL_WEEKS) || 8));

type Store = { alerts: RecallAlert[]; fetchedAt: string; weeks: number };

let mem: Store | null = null;
let failedAt = 0;
let pending: Promise<Store | null> | null = null;

const file = () =>
  process.env.RECALLS_CACHE_PATH ||
  path.join(process.env.VERCEL ? "/tmp" : path.join(process.cwd(), "data"), "recalls.json");

const age = (s: Store) => Date.now() - Date.parse(s.fetchedAt);

function readFile(): Store | null {
  try {
    return JSON.parse(readFileSync(file(), "utf8")) as Store;
  } catch {
    return null;
  }
}

async function get(url: string) {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function download(): Promise<Store> {
  const reports = parseReportList(await get(LIST_URL)).slice(0, WEEKS);
  if (!reports.length) throw new Error("No weekly reports listed");
  const weeks = await Promise.all(
    reports.map(async (r) => {
      const [en, hu] = await Promise.all([
        get(r.url),
        get(r.url.replace("language=en", "language=hu")).catch(() => ""),
      ]);
      return mergeLanguages(parseWeeklyReport(en), parseWeeklyReport(hu));
    }),
  );
  const store = { alerts: weeks.flat(), fetchedAt: new Date().toISOString(), weeks: reports.length };
  try {
    mkdirSync(path.dirname(file()), { recursive: true });
    writeFileSync(file(), JSON.stringify(store));
  } catch (err) {
    console.error("Could not save the recall cache", err);
  }
  return store;
}

// Built-in alerts are added unless the download already has them.
function withSnapshot(alerts: RecallAlert[]) {
  const ids = new Set(alerts.map((a) => a.id));
  return [...alerts, ...snapshotAlerts.filter((a) => !ids.has(a.id))];
}

export async function getAlerts(): Promise<{ alerts: RecallAlert[]; info: RecallInfo }> {
  mem ??= readFile();
  let source: RecallInfo["source"] = "cache";
  const offline = process.env.RECALLS_OFFLINE === "1";
  if (!offline && (!mem || age(mem) > TTL_MS) && Date.now() - failedAt > RETRY_MS) {
    pending ??= download()
      .catch((err) => {
        console.error("Recall download failed", err);
        failedAt = Date.now();
        return null;
      })
      .finally(() => (pending = null));
    const fresh = await pending;
    if (fresh) [mem, source] = [fresh, "live"];
  }
  if (!mem) source = "snapshot";
  return {
    alerts: withSnapshot(mem?.alerts ?? []),
    info: {
      source,
      fetchedAt: mem?.fetchedAt ?? null,
      weeks: mem?.weeks ?? 0,
      alerts: (mem?.alerts.length ?? 0) || snapshotAlerts.length,
    },
  };
}
