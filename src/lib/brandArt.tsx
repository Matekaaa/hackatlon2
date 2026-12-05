// The app mark (a white receipt on the brand green) for generated images:
// the installed-app icons, the Apple touch icon and the share image.
// Plain inline styles: these render through next/og (Satori), not the DOM.
import { brand } from "./site";

const RECEIPT = "M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3zM9 8h6M9 11.5h6M9 15h3.5";

// `inset` is the share of the canvas left around the glyph: larger for
// maskable icons, whose edges a launcher may crop to a circle.
export function AppMark({ size, inset = 0.2, rounded = true }: { size: number; inset?: number; rounded?: boolean }) {
  const glyph = Math.round(size * (1 - inset * 2));
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: brand,
        borderRadius: rounded ? size * 0.22 : 0,
      }}
    >
      <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
        <path d={RECEIPT} />
      </svg>
    </div>
  );
}
