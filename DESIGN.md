# Design

AfterBuy's visual world is **Wallet Passes**: Apple-inspired, phone first. A receipt is a pass (a rounded card in its store's colour), and its details open as inset grouped lists, like iOS Settings. It replaced the earlier stone-and-emerald look (dashed drop zones, emoji icons, stacked bordered boxes) in December 2026, starting with Scan and review.

Product truth lives in PRODUCT.md. The direction contract for the scan screen lives in `.impeccable/surfaces/src-app-scan-page-tsx.md`.

## Tokens (src/app/globals.css)

Semantic roles switch with the theme (`html.dark`). Use them in new code instead of raw colours.

| Role | Utility | Light | Dark | Use |
|---|---|---|---|---|
| Ground | `bg-ground` | #f2f2f7 | #000 | Page background behind groups |
| Cell | `bg-cell` | #fff | #1c1c1e | Grouped list cells, cards |
| Label | `text-label` | #000 | #fff | Primary text |
| Secondary | `text-label-2` | 80% #3c3c43 | 80% #ebebf5 | Hints, footnotes, basis lines |
| Tertiary | `text-label-3` | 60% | 60% | Raw receipt text, empty counts |
| Separator | `border-sep` | hairline | hairline | Inset row separators |
| Fill | `bg-fill`, `bg-fill-2` | translucent grey | | Segmented track, select, hover |
| Tint | `bg-tint`, `text-tint`, `bg-tint-soft` | #248a3d | #30d158 | Primary action, savings, confirmed |
| Warn | `text-warn`, `bg-warn-soft`, `bg-warn-fill` | #c93400 | #ffb340 | "Needs you": the match picker, duplicates |
| Danger | `text-danger`, `bg-danger-soft` | #d70015 | #ff6961 | Errors, delete, reject |

The Tailwind `stone`, `emerald`, `amber` and `red` scales are retuned to the iOS greys, green, orange and red. Screens not yet moved to the roles still sit in the world. On a tint fill, text is white in light mode and black in dark mode (`text-white dark:text-black`).

## Type

The system font (`-apple-system`, SF Pro on Apple devices) with size-specific tracking, as iOS text styles: `text-large-title` (34, bold, −0.022em), `text-title-2` (22, bold), `text-headline` (17, semibold), `text-body` (17), `text-subhead` (15), `text-footnote` (13), `text-caption` (12). Money uses `tabular-nums`. Raw receipt text stays monospace, because it is printed data.

## Components

- **Pass** (`ReceiptCard` in Scanner.tsx): 22px radius, store tint from `src/lib/storeTint.ts` (graphite when the store is unknown), white text. Store and date are on top, with a receipt thumbnail on phones. Next comes the **perforation**, the signature move: notches cut in both edges in `bg-ground` with a dashed tear line. Last are the total at 40px and chips only for what needs attention.
- **Group / Row**: `rounded-2xl bg-cell`. Each row has a 28px Settings tile (white glyph on colour), a title and hint, and a chevron. Separators are inset past the tile (`group-last/*:border-b-0`).
- **Tiles and icons** (`src/components/Icon.tsx`): authored SVGs on a 24px grid with a 1.75 stroke. Categories use `CategoryTile` with their colour from `src/lib/categories.ts`. Emoji are not icons.
- **Segmented control** (`KindControl`): a `bg-fill` track with a white raised thumb.
- **Select** (`CategorySelect`): `bg-fill` pill, no border, no emoji in options.
- **Match picker** (`MatchLine`): a `bg-warn-soft` group with candidates in a white inset list, plus "None of these" in the tint.
- **Bottom action bar**: `material-bar` (translucent, blurred; solid under reduced transparency), sticky under the review. It holds Reject as a danger text button and Add as a filled tint capsule.
- **Navigation** (`Sidebar.tsx`): Settings-style rows with tiles. The active row fills with the tint, counts are quiet numbers, and alerts are red or orange badges. On phones, a translucent top bar has the menu on the left and a centred title; the drawer slides in on a 400ms `cubic-bezier(0.32,0.72,0,1)` curve.

## Motion and feedback

- `pressable`: scale 0.97 on pointer-down.
- Transitions run 120–400ms with ease-out curves.
- Reduced motion drops the scale, the spinners and the pulses.

## Not yet moved

Home, library, categories, warranties, the claim assistant, item and receipt pages, and settings still use the retuned Tailwind scales and some emoji. They should move to the roles and components above, one surface at a time.
