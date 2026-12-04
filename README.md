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
| Spending overview by category | `/` | Real, from receipts scanned in this browser (no database yet) |
| Sidebar: Big purchases, 14 categories, Settings, Log in | all pages | Real navigation; Log in is a placeholder |
| Scan: photo/PDF to line items | `/scan`, `POST /api/receipt` | Real: Gemini reads the receipt live (needs `GEMINI_API_KEY`) |
| Sample receipt | `public/sample-receipt.png`, `/scan?sample=1` | Real with a key. Without a key it returns a stored answer, labelled "Mock" on screen |
| Big purchases | `/big-purchases` | Real: every item at or above the threshold set in Settings (default 50,000 Ft), across categories |
| Currency (HUF, EUR, USD) and converter | `/settings`, `GET /api/rates` | Real: Frankfurter reference rates, cached for 1 hour. Falls back to fixed approximate rates, labelled as such, if the service is down |
| Dark mode | `/settings` | Real: Light, Dark or System |
| Login | `/login` | Mock: single demo user |

Gemini puts each line into one of the categories in `src/lib/categories.ts` (the slugs are its enum). Code then adds the 2-year legal guarantee date for durable categories and checks the lines against the receipt total (within 1%).
