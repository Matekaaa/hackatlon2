// The Tesco receipt we photograph on stage (Budapest, Rumbach Sebestyén utca,
// 6 Dec 2026, 2 372 Ft). When the picked photo is recognised as this receipt,
// the scanner loads the stored reading below straight into review, the same
// way as the built-in samples: no request to /api/receipt, no Gemini call.
// Any other photo is read by Gemini as before.
//
// Recognition happens in the browser, without any API:
// 1. the barcode printed at the bottom of the receipt (Code 128, read with
//    zxing-wasm; its wasm file is served from public/). Tesco prints the
//    date, time, store, till, cashier and transaction number in it: same
//    store, day and minute as `stagePurchase` means this receipt. Works on a
//    NEW photo too. (The total is not in the barcode; the stored total is
//    2 372 Ft.) Or
// 2. SHA-256 of the picked file equals a known photo, or
// 3. a 64-bit perceptual hash (dHash) of the picture is within a few bits of
//    a known photo (the same photo re-saved, resized or converted).
// The barcode needs a sharp photo with the whole barcode in it, held fairly
// straight: a tilt up to about 10 degrees is retried rotated.
// `npm run stage:hashes -- photo.jpg` shows whether a photo is recognised.

import type { RawReceipt } from "./receipt.ts";
import type { Offer } from "./samples.ts";

export const STAGE_ID = "szinpad";

// What a photo must show to be this receipt: store, date and time of the
// purchase, read from the barcode at the bottom (Tesco prints them in it).
export const stagePurchase = { store: "4097", date: "2026-12-06", time: "11:22" };

// A Tesco receipt barcode (Code 128, 28 digits), e.g. the stage receipt's
// 0612261122154097141339900218: 061226 date (DDMMYY), 1122 time, 15,
// 4097 store (shop 44097), 141 till, 3399 cashier, 0021 transaction, 8.
export function parseTescoCode(text: string): { date: string; time: string; store: string } | null {
  const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\d{2}(\d{4})\d{12}$/.exec(text.trim());
  if (!m) return null;
  const [, dd, mm, yy, hh, mi, store] = m;
  return { date: `20${yy}-${mm}-${dd}`, time: `${hh}:${mi}`, store };
}

// Same store, same day and same minute as the stage receipt.
export function codeIsStage(text: string): boolean {
  const p = parseTescoCode(text);
  return !!p && p.store === stagePurchase.store && p.date === stagePurchase.date && p.time === stagePurchase.time;
}

export const stageReceipt: RawReceipt = {
  store: "Tesco Budapest Rumbach Sebestyén utca",
  date: "2026-12-06",
  currency: "HUF",
  total: 2372,
  lines: [
    { rawName: "PIZZA BACON 150G", productName: "Bacon pizza 150 g", productNameHu: "Baconos pizza 150 g", quantity: 1, unitPrice: 435, lineTotal: 435, category: "groceries", kind: "consumable", imItem: 0 },
    { rawName: "TWIX XTRA 75G", productName: "Twix Xtra chocolate bar 75 g", productNameHu: "Twix Xtra csokoládé 75 g", quantity: 1, unitPrice: 599, lineTotal: 599, category: "groceries", kind: "consumable", imItem: 0 },
    { rawName: "CHIO CHILI&LIME55G", productName: "Chio Intense chilli & lime crisps 55 g", productNameHu: "Chio Intense chilli és lime ízű chips 55 g", quantity: 1, unitPrice: 599, lineTotal: 599, category: "groceries", kind: "consumable", imItem: 0 },
    { rawName: "FUZETEA OSZ-RO Z 1.5", productName: "FuzeTea Zero peach & rose iced tea 1.5 l", productNameHu: "FuzeTea Zero őszibarack-rózsa ice tea 1,5 l", quantity: 1, unitPrice: 689, lineTotal: 689, category: "groceries", kind: "consumable", drink: false, imItem: 0 },
    { rawName: "PET VISSZAV. DIJ", productName: "Bottle deposit (PET)", productNameHu: "PET palack visszaváltási díj", quantity: 1, unitPrice: 50, lineTotal: 50, category: "other", kind: "consumable", imItem: 0 },
  ],
};

// The cheapest offers found for the same products at OTHER retailers, checked
// by hand on 6 Dec 2026. The savings check never compares with the shop the
// receipt is from, so Tesco's own cheaper prices are not listed here:
// Twix Xtra 549 Ft, Chio 549 Ft (429 Ft with Clubcard until 16 Dec) and
// FuzeTea Zero 1,5 l 629 Ft on bevasarlas.tesco.hu. No exact match was found
// for the in-store "PIZZA BACON 150G". Árfigyelő prices are added on top
// by the normal lookup after review.
export const stageOffers: Offer[] = [
  {
    rawName: "TWIX XTRA 75G",
    name: "Twix Xtra 2 x 37,5 g (75 g)",
    shop: "Auchan",
    chain: "Auchan",
    price: 589,
    url: "https://auchan.hu/shop/twix-xtra-kekszes-szeletek-karamellaval-tejcsokoladeba-martva-2-x-375-g-75-g.p-461545",
    foundOn: "2026-12-06",
  },
  {
    rawName: "CHIO CHILI&LIME55G",
    name: "Chio Intense chilli és lime 55 g",
    shop: "Kifli.hu",
    chain: "Kifli.hu",
    price: 549,
    url: "https://www.kifli.hu/75476-chio-chips-intense-chili-es-lime-izu-csipos-burgonyachips",
    foundOn: "2026-12-06",
  },
];

// Known photos of the receipt. SHA-256 of the file bytes (hex), and the dHash
// (16 hex digits) of the picture; see dHashOf below.
export const stageHashes: string[] = [
  "50456e37930f531a9e326f91e2bd68062f3422e39d73988058ed683490bf4251", // photo shared 6 Dec 2026 (1440 x 1920)
];
export const stageDHashes: string[] = [
  "332169612038381e", // the same photo
];

// How many of the 64 dHash bits may differ. Re-encoding or resizing the same
// photo changes 0-1 bits, a small crop or tilt 6-7; the other sample and test receipts
// differ in 27-40.
export const DHASH_MAX_DISTANCE = 10;

// dHash of a 9 x 8 grid of grey levels (row by row): one bit per pair of
// neighbours in a row, set when the left one is brighter.
export function dHashFromGrid(grey: ArrayLike<number>): string {
  let bits = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) bits += grey[y * 9 + x] > grey[y * 9 + x + 1] ? "1" : "0";
  }
  let hex = "";
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

export function hammingHex(a: string, b: string): number {
  if (a.length !== b.length) return 64;
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    let v = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (v) {
      n += v & 1;
      v >>= 1;
    }
  }
  return n;
}

// Is this the stage receipt, by its hashes? Pure, for tests and the browser.
export function isStageReceipt(
  sha: string | null,
  dhash: string | null,
  known: { sha: string[]; dhash: string[] } = { sha: stageHashes, dhash: stageDHashes },
  codes: string[] = [],
): boolean {
  if (codes.some(codeIsStage)) return true;
  if (sha && known.sha.includes(sha.toLowerCase())) return true;
  if (dhash && known.dhash.some((k) => hammingHex(k, dhash) <= DHASH_MAX_DISTANCE)) return true;
  return false;
}

// Grid size the picture is drawn at before it is averaged down to 9 x 8, so
// the result does not depend on how a browser scales images.
const CELL = 10;

// Browser only: dHash of an image file (EXIF rotation applied).
export async function dHashOf(file: Blob): Promise<string | null> {
  if (typeof document === "undefined") return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 9 * CELL;
    canvas.height = 8 * CELL;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const grey = new Array<number>(72).fill(0);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const p = (y * canvas.width + x) * 4;
        const cell = Math.floor(y / CELL) * 9 + Math.floor(x / CELL);
        grey[cell] += 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      }
    }
    return dHashFromGrid(grey);
  } finally {
    bitmap.close();
  }
}

// Browser only: SHA-256 of the file bytes, hex.
export async function sha256Of(file: Blob): Promise<string | null> {
  try {
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

// Long edge the photo is scaled to before looking for the barcode: enough
// detail for receipt bars, and about 4 times faster than a full 4000 px photo.
const CODE_EDGE = 2000;
// Tilts tried in turn (degrees); zxing reads a 1D code within about 4 degrees.
const CODE_ANGLES = [0, 7, -7];
// Give up after this long (checked between tries), so a receipt that is not
// the stage one is never held up by more than about this.
const CODE_BUDGET_MS = 1500;

// Wasm file of the barcode reader, served from public/.
const zxingOverrides = {
  locateFile: (p: string, prefix: string) => (p.endsWith(".wasm") ? `/${p}` : prefix + p),
};

// Browser only: fetch and compile the barcode reader ahead of the first scan
// (called when the scan page opens). Never throws.
export function preloadBarcodeReader() {
  if (typeof document === "undefined") return;
  import("zxing-wasm/reader")
    .then(({ prepareZXingModule }) => prepareZXingModule({ overrides: zxingOverrides, fireImmediately: true }))
    .catch(() => {});
}

// Browser only: the 1D barcodes on the photo, [] if none could be read.
// Stops at the first angle that reads one.
export async function barcodesOf(file: Blob): Promise<string[]> {
  if (typeof document === "undefined") return [];
  const started = performance.now();
  const { prepareZXingModule, readBarcodes } = await import("zxing-wasm/reader");
  prepareZXingModule({ overrides: zxingOverrides });
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return [];
  }
  try {
    const scale = Math.min(1, CODE_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return [];
    for (const deg of CODE_ANGLES) {
      if (deg !== 0 && performance.now() - started > CODE_BUDGET_MS) break;
      const a = (deg * Math.PI) / 180;
      const cw = Math.round(Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)));
      const ch = Math.round(Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)));
      canvas.width = cw;
      canvas.height = ch;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, cw, ch);
      ctx.setTransform(1, 0, 0, 1, cw / 2, ch / 2);
      ctx.rotate(a);
      ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const found = await readBarcodes(ctx.getImageData(0, 0, cw, ch), {
        formats: ["Code128", "Code39", "EAN-13", "ITF"],
        tryHarder: true,
        maxNumberOfSymbols: 3,
      });
      const texts = found.filter((r) => r.isValid && r.text).map((r) => r.text);
      if (texts.length > 0) return texts;
    }
    return [];
  } catch {
    return [];
  } finally {
    bitmap.close();
  }
}

// The longest recognition may take, whatever happens (a phone browser that
// stalls on decoding the image or loading the reader): then it is not the
// stage receipt and the photo is read as usual.
const RECOGNISE_MAX_MS = 3000;

// Browser only: is the picked photo the stage receipt? Never throws, never
// takes more than RECOGNISE_MAX_MS. The cheap hashes first; the barcode only
// when they miss.
export async function recogniseStage(file: File): Promise<boolean> {
  if (!file.type.startsWith("image/")) return false;
  const check = async () => {
    const [sha, dhash] = await Promise.all([sha256Of(file), dHashOf(file)]);
    if (isStageReceipt(sha, dhash)) return true;
    return isStageReceipt(null, null, undefined, await barcodesOf(file));
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      check().catch(() => false),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), RECOGNISE_MAX_MS);
      }),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
