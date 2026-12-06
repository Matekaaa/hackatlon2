// The Tesco receipt we photograph on stage (Budapest, Rumbach Sebestyén utca,
// 6 Dec 2026, 2 372 Ft). When the picked photo is recognised as this receipt,
// the scanner loads the stored reading below straight into review, the same
// way as the built-in samples: no request to /api/receipt, no Gemini call.
// Any other photo is read by Gemini as before.
//
// Recognition happens in the browser, without any API:
// 1. SHA-256 of the picked file equals a known photo of the receipt, or
// 2. a 64-bit perceptual hash (dHash) of the picture is within a few bits of
//    a known photo: catches the same photo re-saved, resized, re-encoded or
//    converted (e.g. HEIC to JPEG when picked from the phone gallery).
// A NEW photo of the paper receipt (other angle, light or crop) is not
// recognised by either: add its hashes with `npm run stage:hashes -- photo.jpg`.

import type { RawReceipt } from "./receipt.ts";
import type { Offer } from "./samples.ts";

export const STAGE_ID = "szinpad";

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
): boolean {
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

// Browser only: is the picked photo the stage receipt? Never throws.
export async function recogniseStage(file: File): Promise<boolean> {
  if (!file.type.startsWith("image/")) return false;
  try {
    const [sha, dhash] = await Promise.all([sha256Of(file), dHashOf(file)]);
    return isStageReceipt(sha, dhash);
  } catch {
    return false;
  }
}
