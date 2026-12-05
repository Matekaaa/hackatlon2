# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Anyone shopping in Hungary: households and students doing a weekly shop at one or two chains (Tesco, Spar, Lidl, Aldi, Auchan), expats, and older shoppers who want help when something they bought goes wrong. They buy groceries every week and a few durable items a year, and keep paper receipts in a drawer, where thermal paper fades.

Their jobs:
- After a shop: see whether they overpaid, and where the same basket would have been cheaper.
- After buying something durable: keep the receipt and know how long it is covered.
- When something breaks, is damaged, stolen or unwanted: know their rights and what to do next, with the letter ready.

They use it phone first: photographing the receipt at the till or at home. Desktop is secondary.

## Product Purpose

AfterBuy turns one photo of a receipt (or a PDF, or an order email) into two payoffs:

1. **Groceries:** a savings check against Árfigyelő, the government's daily price table: which one other retailer would have made the whole basket cheapest, by how much, and roughly how much a year at this rate.
2. **Everything durable, plus collectible drinks:** a "digital twin" per item, with the receipt image, price, store, dates, and each guarantee with its own end date, so a warranty, return or insurance claim has its proof.

Success right now is a judged hackathon demo (AI Builders Hackathon, Budapest, Dec 2026): the real loop works end to end, live, and every mock is labelled.

## Positioning

One receipt in, two payoffs out, on real public data and real Hungarian law:
- Prices come from Árfigyelő, not AI guesses. AI reads the receipt and matches abbreviated receipt names to real products; the savings maths and the legal rules are plain code, tested, with no generated numbers.
- Guarantee dates follow the law in code: legal guarantee (kellékszavatosság) 2 years (1 year used), mandatory warranty (jótállás) only for the real 38-item IM list from 10,000 Ft, 2 or 3 years, counted from delivery.
- The claim assistant decides the route (withdrawal, swap, warranty, legal guarantee, extended warranty, insurance, shop goodwill, expired) by rules, lists deadlines, steps and documents, and drafts the letter (English or formal Hungarian, Ön).

## Operating Context

- Receipts are Hungarian, in forints, with cut-short line names ("TS TEJ 2,8% 1L", "A00 Csir.mellf.GMO kg"); by-the-kilo items, discounts and deposit lines are common.
- The app is English by default with a full Hungarian switch in Settings; receipt items are translated. Light, dark or system theme; HUF, EUR or USD display.
- Unsure product matches ask the user to pick one of three candidates in one tap; obvious ones do not ask.
- Judges will look hard at receipt reading and matching quality (one co-founded a receipt-scanning company).

## Capabilities and Constraints

Built: scan (photo/PDF, up to 10 at once) and Gmail import; spending overview by category; library search and filters; Árfigyelő matching (F3) with one-tap fixes (F4); savings report (F5) with per-item "paid → price elsewhere"; classification into consumable / kept / collectible (F6); digital twin (F7); warranties with alerts and calendar export; claim assistant at /warranties/help; receipts ledger; stars and auto-starring.

Mocks, always labelled: login (single demo user), sample receipts, web prices for unmatched lines (demo only, needs FIRECRAWL_API_KEY).

Constraints:
- Gemini free tier: a daily quota can run out; the app must say so plainly and fall back (text match only).
- On Vercel the receipt database and photos live in /tmp: per instance, wiped on redeploy. Fine for the demo, not for keeping data.
- Legal and consumer-rights content is general guidance on Hungarian rules, not legal advice, and says so.

Terminology to keep: Árfigyelő, kellékszavatosság (legal guarantee), jótállás (mandatory warranty), jegyzőkönyv (written record), digital twin, Valuables / Consumables.

Undecided: the spec also describes a home-inventory PDF export and a return-window tracker with an Árukereső price check; check the code before assuming they exist.

## Brand Commitments

- Name: AfterBuy. Pitch: "Photograph your receipt. See what it should have cost, and be ready for any warranty, return or insurance claim."
- Honesty is part of the product: never fabricate a price, saving, product match or legal right; label every mock, estimate and "from" price; show the data date.
- Voice: plain, direct and specific. Hungarian copy for letters and claims uses the formal Ön.

## Evidence on Hand

- Árfigyelő daily price file (GVH), loaded into data/arfigyelo.db; its date shows on screen.
- Five labelled sample receipts (src/lib/samples.ts, images in public/samples/), plus synthetic test receipts and fixtures under tests/fixtures/.
- The product spec in instructions/.
- No real users, testimonials, measured savings or press yet: future work must not invent them.

## Product Principles

1. Real data or nothing: every number comes from Árfigyelő, the receipt or the law in code, with its source shown.
2. Ask only when the answer is needed: confident results stay quiet; the user taps only when the app genuinely can't tell.
3. Proof over memory: keep what a claim will need (receipt image, dates, card status) before anything goes wrong.
4. Next step, not just information: every warning or result says what to do now.
5. Honest demo: make what we can, fake what we can't, and label every fake.

## Accessibility & Inclusion

- Phone first, one-handed use at the till; must work on small screens.
- Two languages (English, Hungarian), with long Hungarian product names and legal terms.
- Older and less technical shoppers are in scope: plain language, readable sizes, clear next steps.
