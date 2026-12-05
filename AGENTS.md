<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## UI text and formatting rules (from the product owner)

- **Capitalise every category, label, tag and chip** in both languages: "Figyelt", "Kilóra mérve", "Lejárt", "Fogyasztási cikk", "Sold by the kilo". The same goes for a status that starts its own line or follows a " · " separator ("… · Lejárt"). Words in the middle of a sentence stay lowercase.
- **No extra context text under titles.** Don't add a subtitle, explanation, "why" line, or other flavour sentence under a heading, card title, switch or button unless the feature can't be understood without it. When in doubt, leave it out, because the owner removes these.
- **The same kind of thing gets the same look.** Elements that sit in similar places and do similar jobs (cards on the home page, tags in a row, dismiss links, fold headers, bottom action buttons) should share their formatting, adjusted only where their content needs it. Before building a new card, tag or button, copy an existing one that does the same job (for example RecallCard follows PriceDropCard).
- One term per concept in both languages (HU "Fogyasztási cikk" / "Értéktárgy", EN "Consumable" / "Valuable"), and always informal "te" in Hungarian.
