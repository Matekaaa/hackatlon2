# Receipt Saver – Hackathon PRD

Dec 4, 2026 · @Schrieber Andras

## Verdict and scope

Build one app with one input: a photo of a receipt. Everything on the receipt gets one of two outcomes. Groceries go into a savings check against Árfigyelő. Every non-consumable item, plus valuable collectibles such as vintage wine or whisky, becomes a "digital twin" with their warranty and receipt saved. Two separate products in 40 hours would lose on the 15% "Scope: real vs fake" criterion.

| Idea | Score /10 | Why |
| --- | --- | --- |
| Receipt → cheaper grocery alternatives (Árfigyelő) | 7 | Real public data, and AI does real work: reading the receipt and matching abbreviated names to products. Weak on originality: it is inspiration #2 on the kick-off slide. |
| Árukereső "where to buy" for electronics | 3 | Árukereső already does this and has no public consumer API. A wrapper around their site has no AI work and no new value. Drop it as a feature. |
| Warranty and insurance digital twin | 7 | A fresh angle on the same receipt, with clear money value (claims people lose to faded receipts). Myner is hiring a Digital Twins Engineer, so the judges care about this concept. |
| Both combined, one receipt in | 8 | One loop, two payoffs, and a demo story with a number at the end. |

One judge, Jared Schrieber, co-founded InfoScout, a receipt-scanning company. He will spot weak receipt parsing at once. Matching quality is the part to get right, not the UI polish.

## Problem, user and value

**Primary user:** a Budapest household or student doing a weekly shop at one or two chains (Tesco, Spar, Lidl, Aldi, Auchan), with no time to compare prices. They also buy a few durable items a year and keep the receipts in a drawer.

**One-line pitch:** Photograph your receipt. See what it should have cost, and be ready for any warranty, return or insurance claim.

### Value proposition 1: groceries

The app gives three concrete results for every receipt (the forint figures below are illustrative, not measured):

1. **What you overpaid.** "This basket was 18,450 Ft. The same products cost 15,900 Ft at Lidl and Aldi today. You paid 2,550 Ft (14%) too much."
2. **Cheaper swaps.** Same category, lower unit price. For example: the branded sour cream at 1,890 Ft/kg versus the store brand at 1,190 Ft/kg. Árfigyelő groups products into 161 categories, so the alternatives are real products, not AI guesses.
3. **Next week's list.** One tap turns the receipt into a shopping list for the cheapest store or two-store split. A yearly figure turns the saving into something people remember: "About 130,000 Ft a year at this rate."

The yearly figure is the hook. A single receipt saving of a few hundred forints feels small. A yearly number that comes from the user's own data does not.

### Value proposition 2: non-consumables and collectibles (digital twin)

Every non-consumable item on a receipt gets a digital twin, whatever its price: product, brand, price, store, date, receipt image, guarantee and warranty end dates, and claim steps. Consumables (food, drinks, toiletries, cleaning products) do not, with one exception: valuable consumables that keep or gain value, such as vintage wine, aged whisky or cognac, get a collectible twin.

- **The rule is product type, not price.** A 3,000 Ft phone cable gets a twin; a 3,000 Ft bottle of wine does not. The LLM decides per line.
- **Collectible exception:** a consumable gets a twin when the receipt or product shows a vintage or age statement ("2015", "18 éves"), or when the unit price is above a set level (proposed 30,000 Ft per bottle, adjustable). The twin stores the bottle, vintage, purchase price, a photo and the receipt, so a theft or damage claim (burglary, house fire) has proof of ownership and value.
- **Legal guarantee (kellékszavatosság):** any new item a consumer buys from a business can be claimed for 2 years from delivery, whatever the price; 1 year for used items.
- **Mandatory warranty (jótállás):** on top of that, only for listed durable categories from 10,000 Ft. 2 years up to 250,000 Ft, 3 years above ([Jogtár, 151/2003 Korm. rendelet](https://net.jogtar.hu/jogszabaly?docid=a0300151.kor)).
- **Proof:** for items up to 50,000 Ft the shop need not issue a warranty card; the receipt is the proof ([Pénzcentrum](https://www.penzcentrum.hu/vasarlas/20250429/valtoztak-a-garancia-jotallas-szabalyai-errol-keves-magyar-vasarlo-tud-rengeteg-arucikket-erint-1178065)). Thermal receipts fade, so the saved image is what keeps the claim alive.
- **Claim pack:** a prefilled Hungarian claim letter to the shop, plus the receipt image. The same twins form an item list for a home insurance claim.

Open questions: which categories are on the mandatory warranty list (10/2024 IM rendelet), so the app can say "warranty" or only "legal guarantee"; and the collectible price level the team wants.

### Value proposition 3: protection after the purchase

The twins become useful when something goes wrong. Four features turn them into money back:

- **Claim assistant (warranty and insurance).** The user describes the problem in words or a photo. The AI decides which route fits: mandatory warranty, legal guarantee, return, or an insurance claim. It lists the documents needed and drafts the letter in formal Hungarian (Ön), or the item list an insurer asks for after a burglary or fire.
- **E-receipt importer.** Online orders never produce a paper receipt. The importer reads order and receipt emails (Gmail, read-only) and PDF invoices, and feeds them into the same pipeline as a photo.
- **Home inventory.** Every twin in one list: item, room, value, photo, receipt. One tap exports a PDF for an insurer, with total value and receipts attached. Collectibles such as wine and whisky sit here too.
- **Return window tracker.** Online purchases can be returned without a reason within 14 days of receiving the goods ([Adózóna](https://adozona.hu/altalanos/Az_online_vasarlasok_eseten_megilleto_14_na_6FE1V6), 45/2014 Korm. rendelet). The twin shows the days left and links to an Árukereső price check. If the item is now cheaper elsewhere, the user can return it and buy it again for less.

## Core loop

One receipt in (photo, PDF or e-mail), two outcomes out. The left branch is the MVP and must work live; the right branch reuses the same extraction.

&#91;embedded content: core loop · one input, two payoffs\]

The split is per line, so one mixed receipt (groceries, a phone cable and a bottle of vintage wine) feeds both branches in the same demo.

## Data sources

Árfigyelő publishes its full price table as a daily Excel download, so the grocery loop can run on real data with no scraping ([daily file](https://cdnarfigyeloprodweu.azureedge.net/excel/arfigyelo_napi_termekadatok.xlsx), linked from [arfigyelo.gvh.hu](https://arfigyelo.gvh.hu/)). The snapshot checked on 4 Dec 2026 holds:

| Measure | Value |
| --- | --- |
| Rows (product × chain) | 25,617 |
| Distinct products (EAN) | 16,191 |
| Categories | 161 |
| Products sold in 2+ chains | 4,242 |
| Chains | Auchan, Rossmann, Müller, Tesco, Spar, dm, Aldi, Penny, Lidl |

Columns: EAN, product name, category ID and name, chain, unit, pack size, min and max price, min and max unit price, number of chains, number of stores, chain's total stores.

What this means for the build:

- **Same product elsewhere** = join on EAN across chains. Only 4,242 products appear in 2+ chains, so most savings will come from swaps, not identical items.
- **Cheaper swap** = same category ID, lowest unit price, at a chain the user accepts.
- **Coverage gap:** Aldi, Lidl and Penny list only 638–723 rows each, against 4,000–5,300 for Auchan and Tesco. Discounter alternatives will be thinner than expected.
- **Price meaning:** Árfigyelő says listed prices hold in at least 80% of a chain's stores. Show "from X Ft", not an exact price.
- **No EAN on receipts.** Hungarian receipts print short names ("TS VÉRNARANCS 1KG"). Matching a receipt line to an EAN is the core AI task.

**Árukereső:** no public consumer API. Its APIs and feeds are for merchants listing products ([feed requirements](https://www.arukereso.hu/static/feed-requirements.html)). Leave it out of the MVP. If time remains, a stretch feature can deep-link to an Árukereső search for a twin's product ("check today's price"). That is a link, not an integration.

## Requirements

The MVP is the grocery loop, the twin, and the four protection features (importer, claim assistant, inventory, return window). Everything marked Stretch gets cut first.

| ID | Requirement | Priority | Done when |
| --- | --- | --- | --- |
| F1 | Input a receipt: phone photo, PDF invoice, or imported e-receipt | MVP | A real paper receipt and a real order email both go in on stage |
| F2 | Extract store, date, line items, quantity, unit price, total | MVP | Sum of extracted lines matches the total within 1%, or the gap is flagged |
| F3 | Match each grocery line to an Árfigyelő product (EAN) with a confidence score | MVP | Top match right on 7 of 10 lines on 5 test receipts |
| F4 | User confirms or fixes low-confidence matches in one tap | MVP | Any match under the threshold shows 3 candidates |
| F5 | Savings report: same product elsewhere + same-category swap, total and yearly saving | MVP | One screen with one big number and per-line reasons |
| F6 | Classify each line as consumable, non-consumable or collectible, by product type, not price | MVP | Mixed receipt splits correctly, including a cheap cable (twin) and a vintage wine (collectible twin) |
| F7 | Digital twin for non-consumables and collectibles: product, price, store, date, receipt image, photo, legal guarantee end, warranty end where it applies | MVP | Twin card shows its dates and receipt |
| F8 | E-receipt importer: connect Gmail read-only, find order and receipt emails, parse them and PDF attachments into the same pipeline | MVP | 3 real order emails from different shops become twins or grocery lines |
| F9 | Claim assistant: from a problem description or photo, pick the route (warranty, legal guarantee, return, insurance), list documents, draft the Hungarian letter (Ön) or the insurer item list | MVP | A broken-headphones case and a burglary case each produce a ready claim pack |
| F10 | Home inventory: all twins with room, value, photo and receipt; PDF export for an insurer | MVP | Export shows items, total value and receipts |
| F11 | Return window tracker: online purchases show days left of the 14-day withdrawal period, plus an Árukereső price-check link | MVP | Imported order shows a countdown and a working link |
| F12 | Reminders before a return deadline or warranty end (email or calendar) | MVP | Reminder created |
| F13 | Next-week shopping list for the cheapest store or two-store split | Stretch | List with per-store totals |
| F14 | Store preference ("I only shop at Lidl and Spar") | Stretch | Report respects the filter |

**Non-goals for the hackathon:** user accounts with passwords, bank or NAV connections, real insurance integrations, store-level (per-shop) prices, iOS/Android native apps.

## AI architecture and stack

AI does four real jobs. Everything else is plain code, which keeps answers checkable.

1. **Receipt reading (vision LLM).** Image in, strict JSON out: store, date, total, and lines with raw name, quantity, unit price and line total. Code checks that the lines add up to the total.
2. **Product matching (search + LLM rerank).** For each line, code pulls the top 10 candidates from the Árfigyelő table: same chain first, fuzzy match on name, pack size from the text ("1KG", "150 g"). The LLM picks one candidate or "none" and gives a confidence score. It never invents a product.
3. **Classification and twin enrichment.** The LLM classifies each line as consumable, non-consumable or collectible, normalises the product name and brand, and drafts the claim letter.

4) **Claim assistant.** The LLM reads the problem description and the twin, chooses the route (warranty, legal guarantee, return, insurance) from rules the code supplies, and drafts the letter or insurer list. Deadlines and eligibility come from code, so the model cannot promise a right the user does not have.

The e-receipt importer uses the same reader as photos: email body or PDF in, the same JSON out.

Prices, savings and warranty dates are computed in code from the data and the law, never by the model.

| Layer | Choice | Why |
| --- | --- | --- |
| Front end | Next.js | Fast mobile-first UI |
| Back end | Supabase (Postgres + storage) or a small Python/FastAPI service | Árfigyelő table loads into Postgres; receipts in storage |
| Search | Postgres trigram (pg\_trgm) on product name, filtered by chain | No extra service |
| Models | One vision-capable LLM for reading; same or cheaper model for rerank (only free AI  api keys) | One API key, fewer moving parts |
| Data load | Script that downloads the daily Excel and upserts it | Shows the data is live, not hand-made |

Cost and speed target: under 15 seconds from photo to report for a 20-line receipt. Batch the rerank calls (all lines in one or two requests).

## Real vs mocked

The hackathon rules penalise undisclosed fakes. This list goes on the demo screen and in the README.

| Part | Status | Note |
| --- | --- | --- |
| Receipt photo → line items | Real | Live vision model on a paper receipt bought this weekend |
| E-receipt import (Gmail) | Real | Team test Google account, read-only scope, app in Google "testing" mode; fallback: upload a .eml or PDF |
| Árfigyelő prices | Real | Daily file loaded by script; show its date on screen |
| Matching and savings maths | Real | Computed live |
| Digital twin and dates | Real | Legal guarantee 2 years; warranty by 151/2003 thresholds; return window 14 days from delivery |
| Claim assistant | Real | Route choice and letters generated live; nothing is sent to a shop or insurer |
| Home inventory and PDF export | Real | Generated from the twins |
| Return-window price check | Link only | Opens an Árukereső search; no integration |
| Insurer submission | Mocked | No insurer API; the PDF is what a user would send |
| Reminders | Mocked unless F12 is built |  |
| User login | Mocked | Single demo user |
| Store-level prices | Not shown | Árfigyelő gives chain-level min/max only |

## Risks, edge cases and trade-offs

The biggest risk is bad matching on stage. A savings number built on a wrong match kills credibility with a receipt-data judge.

| Risk or edge case | Impact | Mitigation |
| --- | --- | --- |
| Wrong product match | High | Confidence threshold; show the matched product next to the receipt line; user confirms low-confidence lines |
| Scope: MVP now has 11 requirements in 40 hours | High | Fixed cut order (Build plan); Stretch items never start before the MVP works end to end |
| Claim assistant states a right the user does not have | High | Code decides deadlines and eligibility; the model only drafts; every letter carries "check before sending" |
| Store not in Árfigyelő (CBA, Coop, local shops) | High | Still match by name across all chains; say "store not tracked" for its own price |
| Gmail access: Google limits unverified apps to listed test users | Medium | Demo on the team's test account; .eml/PDF upload as a fallback |
| Weighed items (kg), multi-buy, discount lines (Lidl Plus, "kedvezmény") | Medium | Parse discount lines and net them off; compare by unit price, never pack price |
| Swap is not like-for-like (brand vs store brand, organic) | Medium | Show swaps as a choice, separate from "same product cheaper"; never add swaps to the headline number without a toggle |
| Consumable vs non-consumable misclassified | Medium | User can move an item between groups in one tap |
| Thin discounter data (Aldi, Lidl, Penny) | Medium | Say so in the report; do not imply a product is missing from the store |
| Data terms: in 2023 the GVH had an unauthorised Árfigyelő app taken down ([Economx](https://www.economx.hu/gazdasag/2023/08/05/figyelmeztet-a-gvh-a-csalok-mar-az-online-arfigyelot-is-hamisitjak-775345/)) | Medium (after the hackathon) | Credit the source; no GVH branding; read the visitor terms before any public launch |
| Receipts, emails and home inventory hold personal data | Medium | Read-only email scope; store privately; delete on request |

Trade-offs to defend in Q&A:

- **Why not Árukereső comparison?** It already exists and has no consumer API. The twin adds what Árukereső lacks: what happens after the purchase.
- **Why chain-level prices?** That is what Árfigyelő publishes at scale; store-level prices would need per-store queries.
- **Why the LLM only reranks?** A model that can only choose from real candidates cannot invent prices or products.

## Build plan, team and demo

The grocery loop and the importer must work end to end by Saturday 18:00. Protection features follow; Stretch only if everything else is done. If behind, cut in this order: F14, F13, F12, then the Árukereső link. Never cut F1–F10.

| When | Goal | Gate |
| --- | --- | --- |
| Fri 20:00–24:00 | Repo, Árfigyelő table in Postgres, receipt → JSON on 3 receipts, Google Cloud project with Gmail test users | Commit history starts after 20:00 |
| Fri night–Sat 10:00 | Candidate search + LLM rerank; Gmail import into the same JSON; buy 5 test receipts at different chains | Scope check with mentors at 10:00 |
| Sat 10:00–18:00 | Savings report, confirm/fix flow, classification, twin cards, return countdown | Grocery loop and email import live on a phone |
| Sat 18:00–24:00 | Claim assistant (warranty + insurance), home inventory, PDF export | Both claim scenarios produce a pack |
| Sun 00:00–10:00 | Fix matching errors; test claim scenarios; real-vs-mock screen; sleep in shifts | 7 of 10 lines matched on every test receipt |
| Sun 10:00–12:00 | Freeze features, rehearse demo 3 times, backup video | Code freeze 12:00 |

**Team of four (roles, assign names):**

- **Receipts and AI:** vision extraction, rerank prompts, claim assistant prompts, test set.
- **Data and back end:** Árfigyelő loader, search, savings maths, Gmail importer, legal date rules.
- **Front end:** upload, report, twin, inventory and claim screens (Lovable), PDF export.
- **Product and pitch (you):** test receipts and order emails, claim scenarios, Hungarian letter templates, real-vs-mock list, demo script, Q&A prep. Also the team leader who signs the prize contract.

**Demo script (aim for 3 to 4 minutes; confirm the slot length at the scope check):**

1. Photograph a real receipt live: groceries, a phone cable and a vintage wine. Payoff: "You overpaid X Ft; about Y Ft a year." The cable and wine become twins.
2. Pull an online order from Gmail: headphones appear as a twin with "9 days left to return" and a price check.
3. "My headphones stopped working": the claim assistant picks warranty and drafts the letter.
4. "We were burgled": the home inventory exports a PDF for the insurer, wine and receipts included.
5. Close on the real-vs-mock screen.

| Criterion (weight) | How this build scores |
| --- | --- |
| Demonstrated value (20%) | A forint figure from a real receipt, plus a warranty claim kept alive |
| User experience (20%) | One photo, one screen with one number; works live on a phone |
| AI-native execution (20%) | Reading and matching are the product; without AI the app does not exist |
| Scope: real vs fake (15%) | Core loop real on public data; mock list on screen |
| Judgement and trade-offs (15%) | Rerank-only design, coverage gaps stated, Árukereső cut on purpose |
| Originality (10%) | Grocery savings + warranty twin from one receipt; the twin angle is the new part |
