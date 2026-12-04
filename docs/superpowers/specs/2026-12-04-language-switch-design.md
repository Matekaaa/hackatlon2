# English / Hungarian language switch: design

Date: 2026-12-04

## Why
Receipts are almost always Hungarian, but the app should be usable in English
(the default) and fully in Hungarian for users who prefer it. Receipt items
must also be readable and categorised in English, whatever language is printed.

## Goals
- The whole app's own text (sidebar, pages, buttons, messages, category and
  group names, Settings) switches between English and Hungarian.
- English is the default. Hungarian is chosen in Settings, in the Appearance
  card next to the light/dark toggle. The choice is remembered per device.
- Every receipt item gets an English name and a Hungarian name from Gemini; the
  app shows the one matching the chosen language. Categories stay
  language-independent codes (`groceries`, `tech`…), so categorising works the
  same in both languages.

## Non-goals
- No extra languages, no auto-detection from the browser.
- No server-side language, no `/en` `/hu` URLs.
- Store names and the printed receipt text (`rawName`) are never translated.

## Approaches considered
- **A. Word list + device setting (picked).** One dictionary file, choice saved
  in localStorage like the theme. Smallest change, mirrors the existing theme
  toggle, no URL changes. Cost: a brief English flash on load in Hungarian mode.
- B. Cookie read on the server. No flash, but with `cacheComponents` every page
  would need restructuring around dynamic data. Too invasive for the demo.
- C. `/en` and `/hu` routes. Moves every page and link. Overkill for one toggle.

## Design
- `src/lib/i18n.ts`: `Lang = "en" | "hu"`, a dictionary with every UI string in
  both languages (including category/group names and taglines), and a
  localStorage-backed `useLang()` / `setLang()` built on the existing
  `makeStore` pattern. `useT()` returns a lookup function for the current
  language. Server snapshot is `"en"`.
- Server page files (`app/**/page.tsx`) keep their structure; their visible text
  moves into a small client `<T k="..."/>` component (or the surrounding client
  component) so it can follow the language.
- `<html lang>` is updated on the client when the language changes.
- `LanguagePicker` client component (styled like `ThemePicker`: 🇬🇧 English /
  🇭🇺 Magyar) added to the Appearance card in Settings, retitled
  "Appearance & language".
- Receipt reading: the schema gains `productNameHu`; the prompt states that
  `productName` is in English and `productNameHu` in Hungarian. The sample
  (mock) receipt gets Hungarian names. A helper `itemName(line, lang)` returns
  `productName` for English and `productNameHu ?? rawName` for Hungarian, so
  receipts saved before this change still show something sensible.
- Dates follow the language (`en-GB` / `hu-HU`); money formatting stays tied to
  the currency as today.
- API error messages: the page shows a translated message for known failures;
  unexpected Gemini error details are shown as-is.

## Left to the builder
- Exact Hungarian wording (natural, short; review with the team).
- Key names in the dictionary.

## Rules
- Nothing is pushed or changed on GitHub until the user says so.
