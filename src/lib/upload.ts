// Client-side helpers for sending receipt files to the API.
//
// Vercel rejects request bodies over about 4.5 MB with a plain-text
// "Request Entity Too Large" page (status 413), before our route runs.
// Phone photos are often bigger than that, so images are scaled down and
// re-encoded as JPEG in the browser before upload.

// Stay safely under Vercel's 4.5 MB body limit (the form adds a little).
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

// Long edge in pixels. Receipts are tall and narrow, so this keeps the small
// print readable for Gemini while landing well under 1 MB in most cases.
const MAX_EDGE = 2400;
const QUALITY = 0.85;

// Returns a smaller JPEG copy of an image, or the original file when it is
// not an image, already small, or the browser can't decode it (e.g. HEIC).
export async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof document === "undefined") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    // A small JPEG that needs no resizing is sent as it is.
    if (scale === 1 && file.size <= 1.5 * 1024 * 1024 && file.type === "image/jpeg") {
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    // JPEG has no transparency: paint white first so PNG receipts stay legible.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
  } finally {
    bitmap.close();
  }
}

// Reads an API response as JSON. When the body is not JSON (Vercel's own
// error pages are plain text), returns an error object with a `code` the
// page can translate instead of throwing a JSON parse error.
export async function readJson(
  res: Response,
): Promise<{ code?: string; detail?: string; error?: string } & Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    if (res.status === 413) return { code: "too_large" };
    if (res.status === 504) return { code: "timeout" };
    return { code: "generic", detail: `HTTP ${res.status}: ${text.slice(0, 120)}` };
  }
}
