# Design

AfterBuy looks like apple.com: calm and editorial. It uses big semibold headlines, plenty of space, light grey sections, white cards, and one accent colour, AfterBuy green. The work is a receipt, a sum or a guarantee date, and the interface stays quiet around it. Nothing is gamified: there are no emoji, badges, rainbow tiles, gradients or bordered alert boxes.

Four decisions set the look: **calm editorial**, an **AfterBuy green** accent, a **thin top bar**, and **expressive moments**.

## Colour (src/app/globals.css)

The semantic tokens switch with `html.dark`. Use the utilities, not raw scales.

| Role | Light | Dark | Utility |
| --- | --- | --- | --- |
| Page | #f5f5f7 | #000 | `bg-ground` |
| Card | #fff | #1d1d1f | `bg-cell` |
| Text | #1d1d1f | #f5f5f7 | `text-label` |
| Secondary text | #6e6e73 | #a1a1a6 | `text-label-2` |
| Tertiary text | #86868b | | `text-label-3` |
| Hairline | #d2d2d7 | #424245 | `border-sep`, `divide-sep/70` |
| Quiet fill (chips, inputs, segmented) | #e8e8ed | | `bg-fill`, `bg-fill-2` |
| Accent: links, primary buttons, focus | #0b7a52 | #3ccf8e | `text-tint`, `bg-tint`, `bg-tint-soft` |
| Money saved | same green | | `text-saving` |
| Needs attention | #b64400 | | `text-warn`, `bg-warn-soft` |
| Error, recall, delete | #e30000 | | `text-danger`, `bg-danger-soft` |

- Green is the only accent. Use it for actions and savings, never for decoration.
- Categories are told apart by name, not by colour or picture. `CategoryTile` renders nothing and `Tile` ignores `color`.
- The stone, emerald, amber and red scales are retuned to match, so older markup still fits. New code uses the tokens.

## Type

- Use the system font (SF Pro on Apple devices), with slightly negative tracking site-wide.
- `text-large-title` is for page titles. The empty home hero uses 40, 56 or 64px semibold.
- `text-title-2` is for section titles. `text-headline` is for card titles. Use `text-subhead`, `text-footnote` and `text-caption` for supporting text.
- Use semibold, never bold. Hierarchy comes from size and grey, not from weight stacking.
- Give numbers `tabular-nums`. Big sums get tight tracking (`-0.03em`).

## Layout and components

- **Global nav** (`Sidebar.tsx`): a translucent 48px bar (`material-bar`) with the wordmark, five 13px links (the active one underlined), settings, log in, and a green Scan pill. On phones the menu button sits on the left and opens a full-screen sheet with large links and categories. There is no sidebar.
- **Content**: one centred column, `max-w-5xl`.
- **Cards**: `rounded-[18px] bg-cell shadow-card` with no border. Rows inside them are split by `divide-sep/70` hairlines.
- **Buttons**:
  - Primary is a green pill: `bg-tint text-white` (black text in dark mode).
  - Secondary is a grey pill: `bg-fill hover:bg-fill-2`.
  - Outlined is `ring-1 ring-tint/50 text-tint`.
  - Destructive is `bg-danger`.
  - Everything pressable gets `pressable`.
- **Chips and filters**: grey `bg-fill` when off, `bg-label text-ground` when on.
- **Segmented controls**: a `bg-fill` track, with the selected segment in `bg-cell` and a small shadow.
- **Inputs**: `bg-fill` or `bg-cell`, no border, with a green focus ring (`focus:ring-2 focus:ring-tint/40`).
- **Status in a list**: a word in `text-warn` or `text-danger`, or a small red dot. Never a coloured pill.
- **Icons**: `Icon.tsx`, one 1.75 stroke. The star is filled when on. No emoji anywhere, except the ✓ ☑ ☐ marks in text.

## Motion

Motion stays subtle, with a few expressive moments.

- **Page entrance**: `app/template.tsx` wraps every page in `page-enter` (420ms fade and 8px rise).
- **Cards settling in**: `rise` (360ms), staggered with `animationDelay` on home cards and the scan pass.
- **Count-up numbers**: `CountUp` animates the home total and the scanned receipt total once (ease-out-quart).
- **Category bars**: drawn in once with `bar-grow`, staggered.
- **Phone menu**: links stagger in (40ms + 25ms each). The menu glyph folds into an X.
- **Press**: `pressable` scales to 0.97.
- **Curves**: `--ease-out` (0.23, 1, 0.32, 1) and `--ease-drawer` (0.32, 0.72, 0, 1).
- **Reduced motion**: everything falls back to a plain fade or no motion. Lists, filters and keyboard actions do not animate.
