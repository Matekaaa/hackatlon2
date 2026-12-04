# English / Hungarian Language Switch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switch the whole app between English (default) and Hungarian from Settings, and show receipt items in the chosen language.

**Architecture:** A typed dictionary (`src/lib/i18n.ts`) holds every UI string in both languages; the chosen language lives in localStorage through the existing `makeStore` pattern (`src/lib/store.ts`). Client components read it with `useT()`; server page files render their text through small client components. Gemini returns `productNameHu` next to the English `productName`.

**Tech Stack:** Next.js 16.5 (cacheComponents), React 19.3, Tailwind 4, @google/genai.

**Spec:** `docs/superpowers/specs/2026-12-04-language-switch-design.md`

## Global Constraints
- English is the default; Hungarian is opt-in in Settings, next to the theme toggle.
- Category slugs never change; only their displayed names/taglines/examples are translated.
- Store names and `rawName` are never translated.
- The repo has no test runner; verification is `npm run lint`, `npm run build` and a browser check.
- Nothing is pushed until the work is verified; push to a feature branch, not `main`.

## Review Focus
- Receipts saved before this change have no `productNameHu`: Hungarian mode must fall back to `rawName`.
- Server-rendered HTML is English; a Hungarian user's page must switch after load without hydration errors.
- Searching must find items by English name, Hungarian name or printed text, in either language.
- Plural forms: Hungarian nouns do not take a plural after a number ("3 tétel"), English does ("3 items").
- Error responses from `/api/receipt` must show a translated message, keeping Gemini's detail when present.

---

### Task 1: Language store, dictionary and picker
**Files:** Create `src/lib/i18n.ts`, `src/components/useT.ts`, `src/components/T.tsx`, `src/components/LanguagePicker.tsx`, `src/components/HtmlLang.tsx`. Modify `src/lib/store.ts`, `src/app/layout.tsx`, `src/app/settings/page.tsx`.
**Produces:** `type Lang = "en" | "hu"`; `useLang(): Lang`, `setLang(l: Lang)` in store; `dict: Record<Lang, Dict>`; `useT(): { t: Dict; lang: Lang }`; `<T k={keyof StringKeys} />`; `categoryText(c, lang)`, `groupText(g, lang)`, `itemName(line, lang)`, `fmtDate(iso, lang)`.
- [ ] Build dictionary (en + hu, `hu: Dict` typed against `en`), store, hook and picker.
- [ ] Add picker to the Appearance card, retitled "Appearance & language"; `HtmlLang` sets `<html lang>`.

### Task 2: Translate pages and components
**Files:** every `src/app/**/page.tsx` and `src/components/*.tsx`.
- [ ] Replace hard-coded text with `t.*`; category/group names via `categoryText`/`groupText`; item names via `itemName`; dates via `fmtDate`.
- [ ] Category and warranty page headers move into client components `CategoryHeader` / `WarrantyHeader`.

### Task 3: Hungarian item names from Gemini
**Files:** `src/lib/receipt.ts`, `src/app/api/receipt/route.ts`, `src/lib/spending.ts`, `src/components/Scanner.tsx`.
- [ ] Schema gains required `productNameHu`; `RawLine.productNameHu?: string`; prompt says `productName` is English, `productNameHu` Hungarian; sample receipt gets Hungarian names.
- [ ] `matchesQuery` also searches `productNameHu`.
- [ ] API errors carry `code` (`no_file | too_large | bad_type | no_key | read_failed`); Scanner shows `t.errors[code]` plus detail for `read_failed`.

### Task 4: Verify and ship
- [ ] `npm run lint` and `npm run build` pass.
- [ ] Browser: switch to Magyar in Settings, check Home, Scan (sample receipt), Library, a category page, a warranty page; switch back to English.
- [ ] Commit on branch `feature/language-switch`; push that branch.
