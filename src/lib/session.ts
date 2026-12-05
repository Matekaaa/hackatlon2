"use client";

import { useSyncExternalStore } from "react";

// Who is signed in, as GET /api/session answered (loaded once per page load
// by SessionProvider). `mode` is the server's kind of sign-in.
export type SessionUser = { id: string; email: string | null; isDemo: boolean; provider: string | null };
export type Session =
  | { status: "loading" }
  | { status: "ready"; mode: "supabase" | "local" | "test"; user: SessionUser | null };

let session: Session = { status: "loading" };
const listeners = new Set<() => void>();

export function setSession(s: Session) {
  session = s;
  listeners.forEach((l) => l());
}
export const getSession = () => session;

export const useSession = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => session,
    () => session,
  );

export async function loadSession(): Promise<Session> {
  const res = await fetch("/api/session", { cache: "no-store" });
  if (!res.ok) throw new Error(`session ${res.status}`);
  const body = (await res.json()) as Omit<Extract<Session, { status: "ready" }>, "status">;
  return { status: "ready", mode: body.mode, user: body.user };
}
