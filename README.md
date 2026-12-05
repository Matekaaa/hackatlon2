# AfterBuy

Photograph your receipt. See what it should have cost, and be ready for any warranty, return or insurance claim.

The product spec is in [`instructions/`](instructions/).

## Run it

```bash
npm install
cp .env.example .env.local   # then paste your Gemini API key
npm run data:arfigyelo        # once a day: loads the Árfigyelő price table
npm run dev
```

Open http://localhost:3000.

Browser checks (Playwright): run `npx playwright install chromium` once, then `npm run test:e2e`. They build the app, start it on port 3210 with no Gemini key, a separate `data/e2e-receipts.db` and a 1,260-row slice of the real Árfigyelő file of 2026-12-05 (`tests/fixtures/arfigyelo-e2e.xlsx`).

Matching checks: `npm run test:unit` (parsers, rules), `npm run test:receipts` (builds synthetic test receipts from the loaded Árfigyelő table, with images), `npm run eval:savings` (which retailer the report picks for each test basket), `npm run eval:match` (accuracy per test set; see `tests/fixtures/receipts/real/README.md` to add real receipts), `npm run eval:classify` (F6: lines in the right kind per test set; with `GEMINI_API_KEY` also a live read of the fixture images). `node scripts/make-test-receipts.ts --sample <id>` renders one app sample's image.

## Gmail import setup

The Gmail import needs a Google OAuth client id (free, about 5 minutes):

1. Open https://console.cloud.google.com/, create a project (e.g. "AfterBuy").
2. APIs & Services → Library → **Gmail API** → Enable.
3. APIs & Services → OAuth consent screen (Google Auth Platform): app name, your email, audience **External**. Under Data access add the scope `.../auth/gmail.readonly`. Under Audience → Test users add every Gmail address that will try it (the app stays in testing mode; only these users can sign in).
4. Clients → Create client → **Web application**. Authorized JavaScript origins: `http://localhost:3000` and the Vercel address (e.g. `https://afterbuy.vercel.app`). No redirect URI is needed.
5. Copy the Client ID into `GOOGLE_CLIENT_ID` in `.env.local` and in Vercel (Settings → Environment Variables). In Vercel, press Redeploy afterwards: a new variable only reaches new deployments.

`gmail.readonly` is a restricted Google scope: going beyond 100 test users would need Google's verification, which a hackathon demo does not.

## What's here so far

The same real/partly/mock split is in the app at `/real-or-mock` ("Real vs mock" in the menu).

| Part | Path | Real or mock |
| --- | --- | --- |
| Spending overview by category | `/` | Real, from receipts scanned in this browser (also saved to the receipt database below) |
| Top bar and phone menu: Overview, Library, Warranties, Receipts, Recalls, Real vs mock, Settings, Log in, Scan; the phone menu also lists Consumables and Valuables with their categories | all pages | Real navigation; Log in is a placeholder |
| Scan: photo/PDF to line items | `/scan`, `POST /api/receipt` | Real: Gemini reads the receipt live (needs `GEMINI_API_KEY`). Up to 10 files at once, read one after another; each is checked and added or rejected on its own, one receipt per page (`?spage=`, `?apage=` for the added ones) |
| Gmail import (idea #17) | `/scan` → Import from Gmail, `src/lib/gmail.ts`, `GET /api/gmail` | Real, needs `GOOGLE_CLIENT_ID` (see "Gmail import setup"). Read-only Google sign-in in the browser; the token stays in the tab. Searches the last year for order / invoice / receipt emails (Hungarian and English subjects, or an invoice-named PDF), skips Promotions and Social. Picked emails go to the normal reader: each PDF attachment as a PDF, an email without one as its text |
| Sample receipts | `src/lib/samples.ts`, images in `public/` | Mock, always labelled: 7 stored receipts (Tesco 2023, MediaMarkt, dm, Decathlon, a department store with glasses, a thermometer, an 18-year whisky, an everyday wine and a used hair dryer for F6/F7, a Rossmann receipt with a recalled face cream, and an eMAG online order whose dates move with today for the return countdown) picked in any combination on `/scan`. They skip Gemini and go straight to review. Between them they show expired, red, amber and green guarantees, paid extra warranty lines, and a consumables-only receipt. `/scan?sample=1` adds the Tesco one directly |
| Library search | `/library` | Real: products, stores and receipts. Several filters at once (`?f=valuable&f=starred`, repeatable; at most 20, junk ignored). Consumables, Valuables, Receipts and categories add sections (OR); Starred and Warranty expiring soon narrow what is shown (AND). The More filters menu is multi-select, with categories always at the bottom. Items and receipts each have their own pager (`?bpage=` for receipts) |
| Sorting | `/library`, `/categories/[slug]` | Real: by date, name, price or store, either way (`?sort=price&dir=asc`). Stores sort and show by brand (`src/lib/chains.ts`): "Decathlon Budaörs" and "Decathlon Corvin" are both Decathlon; unknown shops lose their Kft./Bt. |
| Warranty alerts | item rows, `/settings` | Real: a small ! on rows whose guarantee ends within a month or has used 90% of its time; the bar is red then, amber past 50%, green otherwise. Settings can limit the ! to the Warranties pages |
| Starred and auto-starring | `/library?f=starred`, `/settings` | Real: star any item by hand; items from the amount set in Settings (default 50,000 Ft) are starred automatically, which can be turned off. Receipts have their own stars: star one by hand, or let receipts from 75,000 Ft up star themselves (own switch and amount in Settings). The Starred filter lists starred items and starred receipts, never receipts only because an item on them is starred |
| Receipt database | `data/receipts.db`, `GET/DELETE /api/receipts`, `/api/receipts/[id]`, `/api/receipts/[id]/file` | Real: every scanned receipt and its original file, in SQLite (built into Node 22.13+). Set `RECEIPTS_DB_PATH` to move it |
| Saved receipt page | `/receipts/[id]` | Real: the original photo or PDF and its items; every item elsewhere links here (but not to the page you are already on) |
| Receipts ledger | `/receipts` | Real: every receipt, newest first, grouped by month with totals; store names normalised to the chain (`src/lib/chains.ts`); badges for Mock, lines that don't add up, and warranties; delete with a confirm step. "Overpaid" sums the savings checks of checked receipts ("Not checked yet" for a receipt with nothing comparable), with a yearly figure next to it |
| Pagination on every list | `?page=` and `?per=` in the URL (`?cpage=`/`?vpage=` for the Consumables and Valuables groups, which page independently) | Real: a pager shows only when that list alone is over its smallest page size. Each list has its own page sizes (items, categories and warranties (active and expired page separately) 5/10/25 (default 10), receipts 5/10/20, scanned receipts one at a time 1/2/3, line editor 5/10/20/40). Anything else in the URL is corrected, with at most 100 per page |
| Currency (HUF, EUR, USD) and converter | `/settings`, `GET /api/rates` | Real: Frankfurter reference rates, cached for 1 hour. Falls back to fixed approximate rates, labelled as such, if the service is down |
| Dark mode | `/settings` | Real: Light, Dark or System |
| Árfigyelő prices | `npm run data:arfigyelo` → `data/arfigyelo.db` | Real: the GVH daily file, loaded by script (or `-- <file.xlsx>`); its date shows on screen. Set `ARFIGYELO_DB_PATH` to move it |
| Product matching (F3) | `POST /api/match`, `src/lib/match/` | Real: search for 10 candidates in code, then Gemini picks one or none and gives a confidence. It can only pick a listed candidate. Without a key: best text match only, labelled "Text match only" on screen |
| Savings report (F5) | `POST /api/savings`, `src/lib/savings/`, card on `/scan` and `/receipts/[id]` | Real: computed live from the Árfigyelő table, no AI and no generated text. It prices the whole basket at every other chain and names the one retailer where the basket costs least and what it would save (only the lines that chain lists are compared; matches must be 70%+ or confirmed, discounts netted off, weighed lines by unit price). Not item by item. Lines are also priced as equivalent products (same category, same fat % or kind, price per unit times the quantity bought; famous brands stay locked to the brand, own-brand and commodity items match any), and the card lists how each line was priced |
| Web prices (F5b) | `POST /api/web-prices`, `src/lib/web/` | Demo use only. For lines with no Árfigyelő match, searches retailer webshops (Kifli.hu, Spar, Auchan) through Firecrawl search (needs `FIRECRAWL_API_KEY`, off without it; 2 credits per 10 results). At most 8 lines per receipt, cached 24 h in `data/web-prices.db`, requests paced. Shown as "Web price, not Árfigyelő" with a link and date |
| Yearly figure | savings card, `/receipts` | Real: from your own checked receipts of the last 12 months (2+ receipts spanning 4+ weeks), otherwise one receipt times 52, labelled as a weekly assumption |
| Classification (F6) | `src/lib/classify.ts`, kind control on `/scan` and in item details, `/settings` | Real: Gemini reads each line's product type (consumable, kept, collectible drink), whether it is a drink, a vintage or age statement, its item on the mandatory warranty list and "used". The collectible rule is in code: a drink with an age statement of 10+ years, a vintage at least 5 years old, or from 30,000 Ft a bottle (a Settings value; it re-sorts saved items at once). Glasses in Drugstore or a pet bed in Pets can be kept items; art in Collectibles is a kept item, not a drink. One tap ("Used up / Keep (twin) / Collectible") fixes any line, and survives a rescan. Only used-up lines go to Árfigyelő matching |
| Digital twin (F7) | `src/components/TwinCard.tsx`, `src/lib/warranty.ts`, `src/lib/imList.ts`, `/api/receipts/[id]/lines/[line]/photo` | Real: every kept item and collectible gets a card with price, store, purchase and delivery date, the receipt image, a product photo, and each guarantee with its own end date. Dates come from the law, in code: mandatory warranty only for new goods on the real 38-item IM list (10/2024 IM, the item number is shown) from 10,000 Ft, 2 or 3 years; legal guarantee 2 years (1 year for used items); both counted from delivery when a delivery date is set. Collectibles show proof of ownership and value instead of a guarantee. Product photos are stored in the receipt database (`item_photos`), deleted with their receipt. "Something wrong with it?" opens the claim assistant with the item filled in |
| Product recalls | `/recalls`, red card on `/`, `POST /api/recalls`, `src/lib/recalls/` | Real, no AI. The server downloads the official EU Safety Gate weekly XML reports (English and Hungarian, the last `RECALL_WEEKS` weeks, default 8) at most once a day, cached in `data/recalls.json` (`/tmp` on Vercel, `RECALLS_CACHE_PATH` to move it). Products match by the same barcode (trusted Árfigyelő EAN), or by brand plus model number, or brand plus most words of the alert's product name; a brand alone never matches. "Not mine" hides a hit. One real alert (Nivea face cream, SR/03529/26) is built in, so the Rossmann sample receipt always shows a recall, also offline (`RECALLS_OFFLINE=1`) |
| Price drops | card on `/`, `POST /api/price-drops`, `src/lib/priceDrops/`, `/settings` | Real, no AI: same barcode at the same chain is now cheaper in Árfigyelő than what was paid (last 30 days, or starred lines at any age). Sample receipts use built-in prices labelled "Demo price (sample receipt)". Browser notifications only while the app is open (no server push) |
| Return countdown (F11) | item pages, `src/components/ReturnCountdown.tsx` | Real: 14 days from delivery for online orders (items with a delivery date). The price check is only a link to an Árukereső search, no integration |
| Claim assistant (F9) | `/warranties/help`, `POST /api/claim`, `src/lib/claim.ts` | Real: code picks the route (jótállás, szavatosság, return) and deadlines; Gemini checks the description and rewrites the letter, the template letter is used without a key. Nothing is sent |
| Calendar reminders (F12) | `src/lib/calendar.ts`, `AddToCalendar.tsx` | Real: an .ics file with reminders 30 and 7 days before a guarantee ends, or a Google Calendar link |
| Insurance PDF | `/library` → Insurance PDF…, `src/lib/insurancePdf.ts` | Real: built in the browser from the ticked items. No insurer API: the user sends the PDF |
| Real vs mock page | `/real-or-mock`, `GET /api/status` | Real: this table for the demo, in English and Hungarian, with what the server has on right now (Gemini keys, Árfigyelő file date, recall source live/cache/snapshot, Gmail and Firecrawl keys, /tmp storage, exchange rates). Never shows a key |
| Login | `/login` | Mock: single demo user |

Gemini puts each line into one of the categories in `src/lib/categories.ts` (the slugs are its enum) and reads its kind and IM list item. Code then decides which lines are kept items, adds their guarantee dates (`src/lib/warranty.ts`) and checks the lines against the receipt total (within 1%). Receipts saved before F6/F7 still open: their guarantees fall back to the category and are labelled "estimated from the category".

On Vercel the receipt database, with the uploaded receipt files and product photos, lives in `/tmp`, which is per instance and wiped on redeploy: fine for a demo, not for keeping photos.
