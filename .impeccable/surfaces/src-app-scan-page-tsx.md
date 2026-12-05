---
version: 1
slug: "src-app-scan-page-tsx"
primary_target: "src/app/scan/page.tsx"
related_targets: []
---

# Scan and review

Mode: operate. Phone first; the user is at the till or at home, one hand, often in a hurry.

## Direction contract

THESIS: A receipt is a pass. Each scan becomes one rounded Wallet-style card (store, date, total) and its details open as inset grouped lists, like iOS Settings. It refuses the category default of a dark dashboard with dashed drop-zones, emoji icons and stacked bordered boxes.

OWN-WORLD: iOS system grouped ground (#f2f2f7 light, #000 dark), white / #1c1c1e grouped cells with hairline separators inset from the leading edge, 12px continuous-looking radii on groups, 20px on the pass card. System font with size-specific tracking. Tints: system green for savings and confirmed, orange for "needs you", red only for errors. The pass card carries the store tint. Translucent bars (backdrop-filter) over scrolling content. Drawn SVG icons in one 1.75 stroke, no emoji.

STORY: The user scans, sees the receipt become a pass with its total, sees in one line whether they overpaid and where, taps only the lines that need them, then adds it.

FIRST VIEWPORT: Scan: a large title "Scan", a grouped list of three actions (camera/photos, sample, Gmail) with icons and chevrons, primary is a filled capsule. Review: the pass card (store, date, total in large tabular numerals, checks line), then a "Savings" group with the one-line verdict, then the "Items" group, each row name + paid → elsewhere; the add/reject actions sit in a translucent bottom bar.

FORM: Wallet Passes; Impeccable's pick, position 1 of 7 on the ordered list (the roll assigned position 7). seed:0d24239516d8d303

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
