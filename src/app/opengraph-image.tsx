import { ImageResponse } from "next/og";
import { AppMark } from "@/lib/brandArt";
import { brand, siteName } from "@/lib/site";

// The preview card when a link to AfterBuy is shared (chat apps, social).
export const alt = "AfterBuy: photograph your receipt, see what it should have cost, keep every warranty.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#f5f5f7",
          color: "#1d1d1f",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <AppMark size={96} />
          <div style={{ fontSize: 48, fontWeight: 600, letterSpacing: -1 }}>{siteName}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05 }}>Photograph your receipt.</div>
          <div style={{ fontSize: 36, color: "#6e6e73", lineHeight: 1.3, maxWidth: 980 }}>
            See what it should have cost, and be ready for any warranty, return or insurance claim.
          </div>
        </div>
        <div style={{ display: "flex", height: 8, width: 160, background: brand, borderRadius: 4 }} />
      </div>
    ),
    size,
  );
}
