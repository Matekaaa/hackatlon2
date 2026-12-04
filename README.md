# Receipt Saver

Photograph your receipt. See what it should have cost, and be ready for any warranty, return or insurance claim.

The product spec is in [`instructions/`](instructions/).

## Run it

```bash
npm install
cp .env.example .env.local   # then paste your Gemini API key
npm run dev
```

Open http://localhost:3000.

## What's here so far

| Page | Path | Status |
| --- | --- | --- |
| Landing | `/` | Real (static) |
| Categories | `/categories/[slug]` | Real pages, no items yet |
| Scan | `/scan` | Placeholder: file picker only, Gemini not wired yet |

Categories live in `src/lib/categories.ts`. Big purchases is the featured category.
