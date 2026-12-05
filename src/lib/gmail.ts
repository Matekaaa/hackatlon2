// Idea #17: import e-receipts from Gmail (read-only).
//
// Everything here runs in the browser. Google sign-in (Google Identity
// Services) gives a short-lived access token with the gmail.readonly scope;
// the token stays in memory on this page and is never sent to our server.
// The page searches for order and receipt emails, then turns each chosen
// email into a File: its PDF attachment(s), or the email text when there is
// no PDF. Those files go through the same reader as an uploaded photo/PDF.

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

// Subject words of Hungarian and English order / receipt emails.
const SUBJECT_WORDS = [
  "számla",
  "számlád",
  "e-számla",
  "nyugta",
  "e-nyugta",
  "blokk",
  "rendelés",
  "rendelésed",
  "rendelését",
  "visszaigazolás",
  "vásárlás",
  "receipt",
  "invoice",
  "order",
  "purchase",
];

// The Gmail search. Order emails with a receipt or invoice in the subject,
// or a PDF named like an invoice; newsletters and social mail are left out.
export function receiptQuery(days = 365): string {
  const subject = `subject:(${SUBJECT_WORDS.map((w) => (w.includes("-") ? `"${w}"` : w)).join(" OR ")})`;
  const pdf = "(filename:pdf (számla OR szamla OR invoice OR receipt OR nyugta))";
  return `(${subject} OR ${pdf}) newer_than:${days}d -category:promotions -category:social`;
}

// --- Gmail API message shapes (only the fields used here) -----------------

export type GmailHeader = { name: string; value: string };
export type GmailPart = {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: { attachmentId?: string; size?: number; data?: string };
  parts?: GmailPart[];
};
export type GmailMessage = {
  id: string;
  threadId?: string;
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
};

export type PdfRef = { attachmentId?: string; data?: string; filename: string; size: number };

// One email the user can pick.
export type ReceiptEmail = {
  id: string;
  subject: string;
  from: string; // display name, or the address
  date: string; // ISO time
  snippet: string;
  pdfs: PdfRef[];
  html: string | null; // base64url body parts, decoded on import
  text: string | null;
};

export function header(part: GmailPart | undefined, name: string): string {
  const h = part?.headers?.find((x) => x.name.toLowerCase() === name.toLowerCase());
  return h?.value ?? "";
}

// "Shop Kft. <noreply@shop.hu>" -> "Shop Kft."
export function senderName(from: string): string {
  const m = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (!m) return from.trim();
  return m[1].trim() || m[2].trim();
}

const isPdf = (p: GmailPart) =>
  p.mimeType === "application/pdf" ||
  (p.mimeType === "application/octet-stream" && /\.pdf$/i.test(p.filename ?? ""));

// Walks a message's MIME tree: PDF attachments, and the first HTML and plain
// text bodies (still base64url).
export function walkParts(root: GmailPart | undefined) {
  const pdfs: PdfRef[] = [];
  let html: string | null = null;
  let text: string | null = null;
  const visit = (p: GmailPart) => {
    if (p.filename && isPdf(p) && (p.body?.attachmentId || p.body?.data)) {
      pdfs.push({
        attachmentId: p.body.attachmentId,
        data: p.body.attachmentId ? undefined : p.body.data,
        filename: p.filename,
        size: p.body.size ?? 0,
      });
    } else if (!p.filename && p.body?.data) {
      if (p.mimeType === "text/html" && html == null) html = p.body.data;
      if (p.mimeType === "text/plain" && text == null) text = p.body.data;
    }
    for (const c of p.parts ?? []) visit(c);
  };
  if (root) visit(root);
  return { pdfs, html, text };
}

export function toReceiptEmail(m: GmailMessage): ReceiptEmail {
  const { pdfs, html, text } = walkParts(m.payload);
  const sent = Number(m.internalDate);
  const date = Number.isFinite(sent) && sent > 0 ? new Date(sent) : new Date(header(m.payload, "Date"));
  return {
    id: m.id,
    subject: header(m.payload, "Subject") || "(no subject)",
    from: senderName(header(m.payload, "From")),
    date: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
    snippet: decodeEntities(m.snippet ?? ""),
    pdfs,
    html,
    text,
  };
}

// --- Decoding ---------------------------------------------------------------

export function base64UrlToBytes(data: string): Uint8Array<ArrayBuffer> {
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const base64UrlToText = (data: string) =>
  new TextDecoder("utf-8").decode(base64UrlToBytes(data));

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  euro: "€",
};

const MARKS: Record<string, string> = { acute: "\u0301", uml: "\u0308", dblac: "\u030b" };

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : all;
    }
    // Accented letters: &eacute; &ouml; &odblac; ... (Hungarian has all three kinds).
    const acc = e.match(/^([a-z])(acute|uml|dblac)$/i);
    if (acc) return (acc[1] + MARKS[acc[2].toLowerCase()]).normalize("NFC");
    return ENTITIES[e.toLowerCase()] ?? all;
  });
}

// Order emails are HTML tables. Gemini reads plain text just as well and it
// is a fraction of the size, so rows become lines and cells are tab-separated.
export function htmlToText(html: string): string {
  const text = html
    .replace(/<(script|style|head|title)[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6]|table|section)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, "\t")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(text)
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, (m) => (m.includes("\t") ? "\t" : " ")).trim())
    .filter((l, i, all) => l !== "" || (i > 0 && all[i - 1] !== ""))
    .join("\n")
    .trim();
}

// The text sent to the reader for an email with no PDF.
export function emailBodyText(e: ReceiptEmail): string {
  const body = e.html
    ? htmlToText(base64UrlToText(e.html))
    : e.text
      ? base64UrlToText(e.text).trim()
      : e.snippet;
  return [`From: ${e.from}`, `Date: ${e.date}`, `Subject: ${e.subject}`, "", body].join("\n");
}

// A file name from the subject: "Rendelésed visszaigazolása #123" -> "Rendelesed-visszaigazolasa-123"
export function fileStem(subject: string): string {
  const stem = subject
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return stem || "email";
}

// --- Gmail API calls (browser) ---------------------------------------------

export class GmailError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function gmail<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      msg = ((await res.json()) as { error?: { message?: string } }).error?.message ?? msg;
    } catch {}
    throw new GmailError(res.status, msg);
  }
  return (await res.json()) as T;
}

// Newest matching emails first, at most `max`.
export async function searchReceiptEmails(token: string, max = 25): Promise<ReceiptEmail[]> {
  const q = encodeURIComponent(receiptQuery());
  const list = await gmail<{ messages?: { id: string }[] }>(
    token,
    `/messages?q=${q}&maxResults=${max}`,
  );
  const ids = (list.messages ?? []).map((m) => m.id);
  const messages = await Promise.all(
    ids.map((id) => gmail<GmailMessage>(token, `/messages/${id}?format=full`)),
  );
  return messages.map(toReceiptEmail);
}

// The files to read for one email: each PDF attachment, or else its text.
export async function emailFiles(token: string, e: ReceiptEmail): Promise<File[]> {
  if (e.pdfs.length > 0) {
    return Promise.all(
      e.pdfs.map(async (p) => {
        const data =
          p.data ??
          (await gmail<{ data: string }>(token, `/messages/${e.id}/attachments/${p.attachmentId}`))
            .data;
        return new File([base64UrlToBytes(data)], p.filename, { type: "application/pdf" });
      }),
    );
  }
  return [
    new File([emailBodyText(e)], `${fileStem(e.subject)}.txt`, {
      type: "text/plain;charset=utf-8",
    }),
  ];
}

// --- Google sign-in -----------------------------------------------------------

type TokenResponse = { access_token?: string; error?: string; error_description?: string };
type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void };
type GoogleOAuth = {
  initTokenClient: (c: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type?: string; message?: string }) => void;
  }) => TokenClient;
  revoke: (token: string, done?: () => void) => void;
};
type GoogleWindow = Window & { google?: { accounts?: { oauth2?: GoogleOAuth } } };

let gisLoading: Promise<GoogleOAuth> | null = null;

function loadGis(): Promise<GoogleOAuth> {
  const w = window as GoogleWindow;
  if (w.google?.accounts?.oauth2) return Promise.resolve(w.google.accounts.oauth2);
  gisLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => {
      const o = (window as GoogleWindow).google?.accounts?.oauth2;
      if (o) resolve(o);
      else reject(new Error("Google sign-in did not load."));
    };
    s.onerror = () => {
      gisLoading = null;
      reject(new Error("Google sign-in could not be loaded."));
    };
    document.head.appendChild(s);
  });
  return gisLoading;
}

// Opens Google's consent popup; resolves with an access token (valid ~1 hour).
export async function connectGmail(clientId: string): Promise<string> {
  const oauth = await loadGis();
  return new Promise((resolve, reject) => {
    const client = oauth.initTokenClient({
      client_id: clientId,
      scope: GMAIL_SCOPE,
      callback: (r) =>
        r.access_token
          ? resolve(r.access_token)
          : reject(new Error(r.error_description || r.error || "No access")),
      error_callback: (e) => reject(new Error(e.type === "popup_closed" ? "closed" : e.message || e.type)),
    });
    client.requestAccessToken();
  });
}

export async function disconnectGmail(token: string): Promise<void> {
  const oauth = await loadGis().catch(() => null);
  oauth?.revoke(token);
}

// Emails already imported in this browser, so the list can mark them.
// Per user on a shared browser: the caller passes userKey("gmail-imported")
// (src/lib/store.ts), so a second person is not told their emails were
// already imported. Null (no user yet) reads and writes nothing.
export const IMPORTED_KEY = "gmail-imported";

export function importedIds(key: string | null = IMPORTED_KEY): Set<string> {
  if (!key) return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(key) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function markImported(ids: string[], key: string | null = IMPORTED_KEY) {
  if (!key) return;
  const all = importedIds(key);
  for (const id of ids) all.add(id);
  localStorage.setItem(key, JSON.stringify([...all].slice(-500)));
}
