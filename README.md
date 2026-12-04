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

| Part | Path | Real or mock |
| --- | --- | --- |
| Landing | `/` | Real |
| Sidebar: categories, Settings, Log in | all pages | Real navigation; Log in is a placeholder |
| Scan: photo/PDF to line items | `/scan`, `POST /api/receipt` | Real: Gemini reads the receipt live (needs `GEMINI_API_KEY`) |
| Sample receipt | `public/sample-receipt.png`, `/scan?sample=1` | Real with a key. Without a key it returns a stored answer, labelled "Mock" on screen |
| Category pages | `/categories/[slug]` | Show items from the last scan, kept in the browser only (no database yet) |
| Dark mode | `/settings` | Real: Light, Dark or System, saved in the browser |
| Login | `/login` | Mock: single demo user |

How a line gets its category: Gemini picks the product type (groceries, tech, sneakers, home, collectibles, other). Code then moves any non-consumable at or above 50,000 Ft into **Big purchases** and works out the 2-year legal guarantee date. The lines are also checked against the receipt total (within 1%).

Categories live in `src/lib/categories.ts`; receipt logic in `src/lib/receipt.ts`.
