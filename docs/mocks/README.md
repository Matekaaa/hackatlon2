# Mocked parts of the app

Every part of the app that is not real data or a real live call. Agents keep
this list current: when you add, change or remove a mock, update this file in
the same PR. Do not add in-app disclosure text or suggest it; this list is how
the mocks are tracked.

Last updated: 2026-12-06.

| Mock | Where | What is fake | Labelled in the app |
| --- | --- | --- | --- |
| Sample receipts (4: the big demo receipt "Belvárosi Áruház webshop", Tesco, Belvárosi Áruház, eMAG online) | `src/lib/samples.ts`, images in `public/samples/` | Stored Gemini-style answers for made-up receipts, added without a photo or API key. The big demo one shows every feature on one order (return countdown, 2 price drops, recall, every guarantee kind, collectibles, consumables). Its printed "GARANCIA +2 EV" line is folded into the TV above it (5 years in all), so it is not an item of its own; the 29 990 Ft still counts in the total. It and the eMAG one move with the calendar so their 14-day return countdown always runs; their images keep the date they were rendered on. The big demo one is the one-tap "Load the demo receipt" button at the top of the picker, and `/scan?sample=demo` loads it directly. | "Sample" tag on scan and in Receipts, "Mintablokk" |
| Demo price drops | `DEMO_PRICES` in `src/lib/priceDrops/drops.ts` | Built-in "now" prices (Philips EP2231, Balea shampoo, Sony WH-1000XM5; the headphones and coffee machine also on the big demo receipt) so sample receipts always show a price drop. Only used for receipts added as samples. | "Demo price (sample receipt)" |
| Demo receipt shop offers | `offers` on the "bemutato" sample in `src/lib/samples.ts` | Real offers for the exact same model, looked up by hand on Árukereső on 6 Dec 2026 (Samsung QE65QN70HAU: euronics.hu 239 900 Ft; Sony WH-1000XM5 black: Alza.hu 90 490 Ft), each with its Árukereső link. Added to the sample as exact web prices, so its savings card names Árukereső and counts them. They are a snapshot: real prices move. The TV line was given a real model code for this. | "Web price, not Árfigyelő" with the shop and link, "How we priced it" |
| Stage receipt (recognised photo) | `src/lib/stageReceipt.ts`, `stageResult` in `src/lib/samples.ts`, `enqueue` in `src/components/Scanner.tsx`, `npm run stage:hashes` | A real Tesco receipt (Budapest, Rumbach Sebestyén utca, 6 Dec 2026, 2 372 Ft, 5 lines) typed in by hand from its photo. When a picked photo shows its barcode with the same store, date and minute (read in the browser with zxing-wasm), or matches a known photo of it (same file SHA-256, or a dHash within 10 of 64 bits), the scanner waits 2.5-4 s and loads this stored reading into review like a sample: no request to `/api/receipt`, no Gemini call. A blurry or strongly tilted new photo whose barcode cannot be read goes to Gemini as usual. Comes with two hand-checked offers at other shops (Twix Xtra at Auchan 589 Ft, Chio at Kifli.hu 549 Ft, 6 Dec 2026) as exact web prices. | "Sample" tag on scan and in Receipts (source `mock`) |
| Shared demo account | `src/lib/server/demoData.ts`, `scripts/seed-demo.ts`, `POST /api/account/demo-reset`, `DEMO_EMAIL` | One shared login pre-filled with the sample receipts (all but the big demo receipt, which is added live), their images and a few stars. Reset on demand. | Banner "You are in the shared demo account" |
| Recall snapshot | `src/lib/recalls/snapshot.ts` | A real Safety Gate alert (Nivea Anti Wrinkle day cream, SR/03529/26) always included, so the Belvárosi samples (store and webshop) show a recall even offline. The alert is real, the match to the made-up sample line is staged. | none |
| Fallback exchange rates | `src/lib/currency.ts` | Approximate fixed rates used when the rate service cannot be reached. | "Using approximate fallback rates" in Settings |
| Test fixtures | `tests/fixtures/` (`arfigyelo-e2e.xlsx`, `photo.png`, `receipts/`, `web/`) | Small fake price table, photo and web pages for end-to-end tests only. | n/a (tests only) |
| Test receipt images | `scripts/make-test-receipts.ts` | Generated receipt images for manual and e2e testing. | n/a (tests only) |

Not mocks (real data, listed so nobody doubts them): the Árfigyelő (GVH)
price table, the EU Safety Gate recall feed, live exchange rates
(Frankfurter), Gemini receipt reading and letter polishing, web prices
(Firecrawl) when switched on.
