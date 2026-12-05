// Where to go after signing in. Only a same-origin path is accepted
// ("/receipts/x?y=1"); anything that could leave the site ("//evil.com",
// "https://evil.com", "/\evil") falls back to the home page.
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 2048) return fallback;
  if (!next.startsWith("/")) return fallback;
  // "//host" and "/\host" are read by browsers as another origin.
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback;
  // No control characters or backslashes anywhere (some browsers turn "\" into "/").
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  try {
    const u = new URL(next, "http://afterbuy.invalid");
    if (u.origin !== "http://afterbuy.invalid") return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
