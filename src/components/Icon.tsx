// AfterBuy's icon set: drawn on a 24px grid, one 1.75 stroke, round joins.
// Decorative by default (aria-hidden); pass `label` when the icon is the
// only thing that says what a control does.

const paths = {
  home: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z",
  camera:
    "M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM12 16a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M15.3 15.3 20 20",
  star: "m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z",
  alert: "M12 4.5 21 19.5H3zM12 10v4M12 16.8v.2",
  receipt:
    "M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3zM9 8h6M9 11.5h6M9 15h3.5",
  // Lucide "settings" (ISC licence)
  gear:
    "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5a7.5 7.5 0 0 1 15 0",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  chevronRight: "m9.5 5.5 6.5 6.5-6.5 6.5",
  chevronLeft: "m14.5 5.5-6.5 6.5 6.5 6.5",
  chevronDown: "m5.5 9.5 6.5 6.5 6.5-6.5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 10.5v6M14 10.5v6",
  mail: "M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7",
  photo: "M4 5.5h16v13H4zM4 15.5l4.5-4.5 4 4 2.5-2.5 5 5M15.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3",
  arrowRight: "M5 12h14M13.5 6.5 19 12l-5.5 5.5",
  shield: "M12 3.5 19 6v6c0 4.2-3 7.4-7 8.5-4-1.1-7-4.3-7-8.5V6z",
  sparkle: "M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5",
  doc: "M6.5 3.5h7l4 4v13h-11zM13.5 3.5v4h4M9 12h6M9 15.5h6",
  tag: "M3.5 12.5V4.5h8l9 9-8 8zM8 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2",
  // Categories
  cart: "M3.5 4.5h2.2l2.1 10.5h10.4L20.5 8H6.8M9.5 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2M17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2",
  drop: "M12 3.5s6 6.4 6 10.8A6 6 0 0 1 6 14.3C6 9.9 12 3.5 12 3.5",
  paw: "M12 19.5c-3 0-5-1.6-5-3.5 0-2.4 2.5-4.5 5-4.5s5 2.1 5 4.5c0 1.9-2 3.5-5 3.5M6 11a1.6 1.8 0 1 0 0-3.6A1.6 1.8 0 0 0 6 11M18 11a1.6 1.8 0 1 0 0-3.6 1.6 1.8 0 0 0 0 3.6M9.5 8a1.6 1.9 0 1 0 0-3.8 1.6 1.9 0 0 0 0 3.8M14.5 8a1.6 1.9 0 1 0 0-3.8 1.6 1.9 0 0 0 0 3.8",
  box: "M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9",
  bolt: "M13 3.5 5.5 13.5H12l-1 7 7.5-10H12z",
  sofa: "M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11M3.5 12.5a1.5 1.5 0 0 1 3 0V14h11v-1.5a1.5 1.5 0 0 1 3 0V18h-17zM5.5 18v1.5M18.5 18v1.5",
  bike: "M6 17.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 17.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 14.5l3.5-6.5h5L18 14.5M9.5 8 12 14.5h-6M14 5.5h2",
  shirt: "M8.5 4 4 6.5l1.5 4L7.5 10v10h9V10l2 .5 1.5-4L15.5 4a3.5 3.5 0 0 1-7 0",
  puzzle: "M5 8.5h3.5a2 2 0 1 1 4 0H16V12a2 2 0 1 1 0 4v3.5H5V16a2 2 0 1 0 0-4z",
  bottle: "M10 3.5h4v3l1.5 3V20a.5.5 0 0 1-.5.5H9a.5.5 0 0 1-.5-.5V9.5L10 6.5zM8.5 12.5h7",
  gem: "M7 4.5h10l3.5 5L12 20 3.5 9.5zM3.5 9.5h17M9.5 4.5 8 9.5l4 10.5 4-10.5-1.5-5",
  compact: "M6 9.5h12M6 14.5h12",
  detailed: "M6 6h12M6 10h12M6 14h12M6 18h12",
} as const;

export type IconName = keyof typeof paths;

export default function Icon({
  name,
  size = 20,
  label,
  className = "",
  strokeWidth = 1.75,
  filled = false,
}: {
  name: IconName;
  size?: number;
  label?: string;
  className?: string;
  strokeWidth?: number;
  filled?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={paths[name]} />
    </svg>
  );
}

const categoryIcons: Record<string, IconName> = {
  groceries: "cart",
  drugstore: "drop",
  pets: "paw",
  other: "box",
  tech: "bolt",
  home: "sofa",
  sports: "bike",
  fashion: "shirt",
  entertainment: "puzzle",
  collectibles: "bottle",
  "valuables-other": "gem",
};

// A row's leading glyph, in the accent colour. The world is neutral: colour
// is not used to tell rows apart, so `color` is accepted and ignored.
export function Tile({
  icon,
  size = 28,
  className = "",
}: {
  icon: IconName;
  color?: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={`grid shrink-0 place-items-center text-tint ${className}`}
    >
      <Icon name={icon} size={Math.round(size * 0.78)} />
    </span>
  );
}

// Categories are told apart by name, not by colour or picture.
export function CategoryTile(_: { slug: string; color: string; size?: number; className?: string }) {
  void _;
  return null;
}

export { categoryIcons };
