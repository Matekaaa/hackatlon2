import { ImageResponse } from "next/og";
import { AppMark } from "@/lib/brandArt";

// Icons for the web app manifest: /icons/192.png, /icons/512.png and a
// maskable /icons/maskable-512.png (full-bleed, glyph inside the safe zone).
const files: Record<string, { size: number; maskable: boolean }> = {
  "192.png": { size: 192, maskable: false },
  "512.png": { size: 512, maskable: false },
  "maskable-512.png": { size: 512, maskable: true },
};

export function generateStaticParams() {
  return Object.keys(files).map((file) => ({ file }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const spec = files[(await params).file];
  if (!spec) return new Response("Not found", { status: 404 });
  const { size, maskable } = spec;
  return new ImageResponse(<AppMark size={size} inset={maskable ? 0.28 : 0.2} rounded={!maskable} />, {
    width: size,
    height: size,
  });
}
