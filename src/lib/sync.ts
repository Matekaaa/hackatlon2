"use client";

import { useSyncExternalStore } from "react";

// Writes to the server, with retries. Each write has a key (one receipt, the
// settings...); a newer write with the same key replaces a pending one. A
// failed write (network, 5xx, 429) is retried with backoff and shows a calm
// "Not saved, will retry" notice; it is never silently dropped. A 4xx answer
// (bad request, not found, signed out) will not get better by retrying.

type Job = () => Promise<Response>;
const pending = new Map<string, Job>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const failing = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const retryable = (res: Response | null) =>
  !res || res.status >= 500 || res.status === 408 || res.status === 429;

async function attempt(key: string, tries: number, onOk?: (res: Response) => void): Promise<boolean> {
  const job = pending.get(key);
  if (!job) return true;
  let res: Response | null = null;
  try {
    res = await job();
  } catch {}
  // A newer write for the same key took over; it reports for itself.
  if (pending.get(key) !== job) return true;
  if (!retryable(res)) {
    pending.delete(key);
    if (failing.delete(key)) notify();
    if (res!.ok) onOk?.(res!);
    else console.warn(`Saving to the server was refused (${res!.status}).`);
    return res!.ok;
  }
  if (!failing.has(key)) {
    failing.add(key);
    notify();
  }
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => attempt(key, tries + 1, onOk), Math.min(60_000, 2_000 * 2 ** tries)));
  return false;
}

// Send a write now (true when it was saved on the first try).
export function enqueue(key: string, job: Job, onOk?: (res: Response) => void): Promise<boolean> {
  pending.set(key, job);
  clearTimeout(timers.get(key));
  return attempt(key, 0, onOk);
}

// Forget a pending write (e.g. the receipt was deleted meanwhile).
export function cancel(key: string) {
  pending.delete(key);
  clearTimeout(timers.get(key));
  if (failing.delete(key)) notify();
}

// Signing out: nothing of the previous user is sent any more.
export function cancelAll() {
  for (const key of [...pending.keys()]) cancel(key);
}

export const useSyncFailing = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => failing.size > 0,
    () => false,
  );
