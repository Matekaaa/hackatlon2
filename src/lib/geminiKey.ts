// Reads GEMINI_API_KEY, tolerating the usual copy-paste slips from .env.local
// into the Vercel dashboard: surrounding whitespace, newlines, or quotes.
export function geminiKey(): string | undefined {
  const raw = process.env.GEMINI_API_KEY;
  if (!raw) return undefined;
  const key = raw.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  return key || undefined;
}
