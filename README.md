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
| Sidebar: Starred, Consumables and Valuables (10 categories), Warranties, Settings, Log in | all pages | Real navigation; Log in is a placeholder |
| Scan: photo/PDF to line items | `/scan`, `POST /api/receipt` | Real: Gemini reads the receipt live (needs `GEMINI_API_KEY`) |
| Sample receipt | `public/sample-receipt.png`, `/scan?sample=1` | Real with a key. Without a key it returns a stored answer, labelled "Mock" on screen |
| Starred and auto-starring | `/library?f=starred`, `/settings` | Real: star any item by hand; items from the amount set in Settings (default 50,000 Ft) are starred automatically, which can be turned off |
| Receipt database | `data/receipts.db`, `GET/DELETE /api/receipts`, `/api/receipts/[id]`, `/api/receipts/[id]/file` | Real: every scanned receipt and its original file, in SQLite (built into Node 22.13+). Set `RECEIPTS_DB_PATH` to move it |
| Saved receipt page | `/receipts/[id]` | Real: the original photo or PDF and its items; every item links here |
| Currency (HUF, EUR, USD) and converter | `/settings`, `GET /api/rates` | Real: Frankfurter reference rates, cached for 1 hour. Falls back to fixed approximate rates, labelled as such, if the service is down |
| Dark mode | `/settings` | Real: Light, Dark or System |
| Login | `/login` | Mock: single demo user |

Gemini puts each line into one of the categories in `src/lib/categories.ts` (the slugs are its enum). Code then adds the 2-year legal guarantee date for durable categories and checks the lines against the receipt total (within 1%).
