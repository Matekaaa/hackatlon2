import { ImageResponse } from "next/og";
import { AppMark } from "@/lib/brandArt";

// The home-screen icon on iPhone and iPad (iOS rounds the corners itself).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<AppMark size={180} inset={0.22} rounded={false} />, size);
}
