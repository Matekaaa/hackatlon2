import { GoogleGenAI } from "@google/genai";

// Gemini API keys, with automatic fallback when one runs out of free quota.
//
// Set GEMINI_API_KEYS to several keys separated by commas, semicolons, spaces
// or new lines. GEMINI_API_KEY (one key) still works and is tried after them.
// Each key is cleaned of the usual copy-paste slips from .env.local into the
// Vercel dashboard: surrounding whitespace, new lines, or quotes.
// Key values are never logged; logs name a key by its position (#1, #2, ...).

function clean(raw: string): string {
  return raw.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
}

export function geminiKeys(env: Record<string, string | undefined> = process.env): string[] {
  const list = clean(env.GEMINI_API_KEYS ?? "")
    .split(/[\s,;]+/)
    .map(clean);
  const keys = [...list, clean(env.GEMINI_API_KEY ?? "")].filter(Boolean);
  return [...new Set(keys)];
}

// The first key, or undefined when none is set (used as "is AI on?").
export function geminiKey(): string | undefined {
  return geminiKeys()[0];
}

// The free tier's "too many requests" / "daily quota used up" answer.
export function isQuotaError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(message);
}

// How long to leave a key alone after a quota error. A per-minute limit
// clears soon; a per-day limit not before tomorrow, so wait an hour before
// trying it again. The API's own retryDelay wins when it is longer.
export function cooldownMs(err: unknown): number {
  const message = err instanceof Error ? err.message : String(err);
  const delay = message.match(/retryDelay"?\s*:\s*"?(\d+(?:\.\d+)?)s/);
  const asked = delay ? Math.ceil(Number(delay[1]) * 1000) : 0;
  const base = /PerDay/i.test(message) ? 60 * 60_000 : /PerMinute/i.test(message) ? 60_000 : 10 * 60_000;
  return Math.max(base, asked);
}

type Content = { text?: string };
export type GenAI = { models: { generateContent(req: unknown): Promise<Content> } };
type Factory = (apiKey: string) => GenAI;

// Per server instance: key -> time it may be tried again.
const resting = new Map<string, number>();

export function resetGeminiKeys(): void {
  resting.clear();
}

// A Gemini client that sends each call with the first key that has quota
// left. On a quota error it rests that key and retries with the next one.
// Only when every key is out does the quota error reach the caller, so the
// routes still show "daily AI quota used up". Other errors are not retried.
// Returns null when no key is set.
export function geminiClient(
  keys: string[] = geminiKeys(),
  make: Factory = (apiKey) => new GoogleGenAI({ apiKey }),
  now: () => number = Date.now,
): GenAI | null {
  if (keys.length === 0) return null;
  const clients = new Map<string, GenAI>();
  const client = (k: string) => {
    let c = clients.get(k);
    if (!c) clients.set(k, (c = make(k)));
    return c;
  };
  return {
    models: {
      async generateContent(req: unknown): Promise<Content> {
        const t = now();
        let order = keys.filter((k) => (resting.get(k) ?? 0) <= t);
        // All resting: try the one that recovers first, in case it already has.
        if (order.length === 0) {
          order = [[...keys].sort((a, b) => (resting.get(a) ?? 0) - (resting.get(b) ?? 0))[0]];
        }
        let last: unknown;
        for (const k of order) {
          try {
            const res = await client(k).models.generateContent(req);
            resting.delete(k);
            return res;
          } catch (err) {
            if (!isQuotaError(err)) throw err;
            last = err;
            const wait = cooldownMs(err);
            resting.set(k, now() + wait);
            console.warn(
              `Gemini key #${keys.indexOf(k) + 1} of ${keys.length} is out of quota; resting it ${Math.round(wait / 1000)} s`,
            );
          }
        }
        throw last;
      },
    },
  };
}
