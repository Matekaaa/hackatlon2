// Every piece of the app's own text, in English and Hungarian.
// English is the default; the choice lives in the browser (see store.ts).
// To add a text: add it to `en`, then TypeScript will ask for it in `hu`.

import type { Category, GroupId } from "./categories";
import type { GuaranteeType } from "./warranty";
import { capCount } from "./format";

export type Lang = "en" | "hu";
export const LANGS: Lang[] = ["en", "hu"];

const s = (n: number, one: string, many: string) => (n === 1 ? one : many);

const en = {
  nav: {
    home: "Home",
    scan: "Scan a receipt",
    library: "Search library",
    starred: "Starred",
    warranties: "Warranties",
    receipts: "Receipts",
    allReceipts: "All receipts",
    settings: "Settings",
    login: "Log in",
    openMenu: "Open menu",
    closeMenu: "Close menu",
  },
  items: (n: number) => `${n} ${s(n, "item", "items")}`,
  sort: {
    label: "Sort by",
    keys: { date: "Date", name: "Name", price: "Price", store: "Store" },
    dirLabel: "Order",
    flip: "Reverse the order",
    dir: {
      date: { desc: "Newest first", asc: "Oldest first" },
      name: { asc: "A–Z", desc: "Z–A" },
      price: { desc: "Highest first", asc: "Lowest first" },
      store: { asc: "A–Z", desc: "Z–A" },
    },
  },
  pager: {
    showing: (a: number, b: number, n: number) =>
      a === b ? `${a} of ${n}` : `${a}–${b} of ${n}`,
    perPage: "Per page",
    nav: "Pages",
    prev: "Previous page",
    next: "Next page",
    page: (n: number) => `Page ${n}`,
  },
  // Same, but shows 99+ above 99 (for tight labels).
  itemsShort: (n: number) => `${capCount(n)} ${s(n, "item", "items")}`,
  overview: {
    heroTitle: "Photograph your receipt.",
    heroText:
      "See where your money goes by category, and keep every warranty, return and insurance claim ready.",
    scan: "Scan a receipt",
    sample: "Try the sample receipt",
    totalSpent: "Total spent",
    itemsFromReceipts: (n: number, r: number) =>
      `${n} ${s(n, "item", "items")} from ${r} ${s(r, "receipt", "receipts")}`,
    starredText: (n: number) =>
      `${n} starred ${s(n, "item", "items")}, across all categories, with receipts and guarantee dates kept.`,
    open: "Open →",
  },
  scan: {
    title: "Scan a receipt",
    intro:
      "Take a photo of a paper receipt or upload a PDF invoice. Gemini reads every line, and each item is sorted into a category.",
    choose: "Choose a photo or PDF",
    sample: "Use a sample receipt",
    sampleHint: "Pick from 4 ready-made receipts: no photo or API key needed",
    pickTitle: "Choose sample receipts",
    pickText: "Pick one or more. They skip the AI and go straight to checking, marked as samples.",
    pickClose: "Close without adding",
    pickAdd: (n: number) => (n === 0 ? "Add to check" : `Add ${n} to check`),
    pickAll: "Select all",
    pickNone: "Clear selection",
    reading: "Reading the receipt…",
    receiptAlt: "Receipt",
    sumOk: (n: number) => `✓ ${n} ${s(n, "line adds", "lines add")} up to the total`,
    sumOff: (sum: string) => `⚠ Lines add up to ${sum}, not the total`,
    live: (model: string) => `Read live by ${model}`,
    mock: "Sample: stored answer, not read by AI",
    editTitle: "Edit items",
    editText:
      "Fix a category, or remove a line that isn't yours. An item moves to Consumables or Valuables with its category, and its guarantee date follows.",
    seeOverview: "See your spending overview →",
    reviewTitle: "Check this receipt before adding it",
    reviewText: "Nothing is saved yet. Add it to your spending, or reject it.",
    accept: "✓ Add receipt",
    reject: "✕ Reject",
    accepted: "Receipt added.",
    rejected: "Receipt rejected. Nothing was saved.",
    acceptedNoDb: "Receipt added in this browser. The server copy could not be saved.",
    scanAnother: "Scan another receipt",
    openReceipt: "Open receipt →",
    remove: "Remove",
    removeLabel: (name: string) => `Remove ${name}`,
    noLines: "No items left. Reject the receipt, or scan it again.",
    chooseMany: "Choose photos or PDFs",
    chooseHint: (n: number) => `Several at once is fine, up to ${n}`,
    tooMany: (n: number, max: number) =>
      `You picked ${n} files. Only the first ${max} are read; add the rest in another batch.`,
    pendingTitle: (n: number) => `To check · ${n}`,
    addedTitle: (n: number) => `Added · ${n}`,
    dismiss: "Dismiss",
    allChecked: "All receipts checked.",
  },
  match: {
    checking: "Looking up the products in Árfigyelő…",
    source: (date: string | null) =>
      `Árfigyelő prices (GVH)${date ? `, data from ${date}` : ""}.`,
    fuzzy: "Text match only, no AI check (no GEMINI_API_KEY).",
    noData: "Árfigyelő prices are not loaded on this server, so products were not looked up.",
    failed: "The Árfigyelő lookup failed. The receipt can still be added.",
    storeNotTracked: "This store is not in Árfigyelő; matched across all chains.",
    label: "Árfigyelő",
    none: "No matching product found",
    unsure: "unsure",
    confidence: (pct: number) => `${pct}% sure`,
  },
  errors: {
    no_file: "No file uploaded.",
    too_large: "File is larger than 10 MB.",
    bad_type: "Upload an image or a PDF.",
    no_key:
      "GEMINI_API_KEY is not set. Add it to .env.local, or try the sample receipt.",
    read_failed: "Could not read the receipt.",
    generic: "Something went wrong.",
  },
  library: {
    title: "Search library",
    intro:
      "Every item from every receipt, split into consumables and valuables. Star an item to find it again under Starred.",
    all: "All",
    placeholder: "Search products or stores…",
    searchLabel: "Search the library",
    filterLabel: "Filter",
    noReceipts: "No receipts yet. Scan one to fill your library.",
    noStarred: "Nothing starred yet. Tap ☆ next to an item or a receipt.",
    noMatch: "No matching items.",
    receipts: "Receipts",
    receiptsCount: (n: number) => `${n} ${s(n, "receipt", "receipts")}`,
    more: "More filters",
    expiring: "Warranty expiring soon",
    noExpiring: "No guarantee runs out soon.",
    closeFilters: "Close filters",
    removeFilter: (name: string) => `Remove filter: ${name}`,
    or: "or",
    and: "and",
    summary: (scope: string, narrow: string) =>
      [scope && `Showing ${scope}`, narrow && `only ${narrow}`].filter(Boolean).join(", "),
  },
  item: {
    expired: (label: string, d: string) => `${label} expired ${d}`,
    until: (d: string) => `until ${d}`,
    paidFor: (name: string) => `Paid extended warranty for ${name}`,
    inclPaid: (y: number) => `incl. +${y} ${s(y, "yr", "yrs")} paid warranty from the receipt`,
    freeAsk: "Got a free extra warranty?",
    freeLabel: "Free extra from the store or maker (not paid)",
    none: "none",
    star: "Star",
    unstar: "Unstar",
    starItem: "Star item",
    unstarItem: "Unstar item",
    categoryOf: (name: string) => `Category of ${name}`,
    autoStarred: "Starred automatically for its price",
    details: "Show details",
    hideDetails: "Hide details",
    hide: "Hide",
    viewReceipt: "Open the saved receipt →",
    delete: "🗑️ Delete item",
    deleteAsk: "Delete this item from its receipt?",
    deleteYes: "Delete",
    deleteNo: "Cancel",
  },
  ledger: {
    title: "Receipts",
    intro:
      "Every receipt you added, newest purchase first. Open one to see the original file and its items.",
    count: (n: number) => `${n} ${s(n, "receipt", "receipts")}`,
    receiptsLabel: "Receipts",
    spent: "Total spent",
    overpaid: "Overpaid",
    overpaidNone: "Not checked yet",
    overpaidHint: (checked: number, n: number) =>
      checked === 0
        ? "No receipt has been checked against Árfigyelő prices yet."
        : `From ${checked} of ${n} receipts checked against Árfigyelő prices.`,
    month: (label: string, n: number, total: string) =>
      `${label} · ${n} ${s(n, "receipt", "receipts")} · ${total}`,
    mock: "Mock",
    mockTitle: "Stored sample answer, not read live",
    sampleTitle: "The sample receipt (not a real purchase)",
    sumOff: "Lines don't add up",
    warranties: (n: number) => `🛡 ${n} ${s(n, "warranty", "warranties")}`,
    file: { photo: "Photo", pdf: "PDF", sample: "Sample", none: "No file" },
    actions: "Receipt actions",
    delete: "🗑️ Delete receipt",
    deleteAsk: (n: number) =>
      `Delete this receipt and its ${n} ${s(n, "item", "items")}?`,
    deleteYes: "Delete",
    deleteNo: "Cancel",
    deleteFailed: "Removed here, but the server copy could not be deleted.",
    empty: "No receipts yet",
    scan: "📷 Scan a receipt",
    trySample: "Try the sample receipt",
    loading: "Loading receipts…",
  },
  receipt: {
    title: "Saved receipt",
    loading: "Loading the receipt…",
    notFound: "This receipt is not in the database.",
    noFile:
      "Scanned before receipts were saved to the database, so the original file is not available.",
    original: "Original receipt",
    openFile: "Open the original file",
    items: "Items on this receipt",
    total: "Total",
    scanned: (d: string) => `Scanned ${d}`,
    star: "Star receipt",
    unstar: "Unstar receipt",
  },
  category: {
    mandatoryNote:
      " Items from 10,000 Ft get the mandatory warranty (kötelező jótállás, 2 or 3 years), cheaper ones the 2-year legal guarantee, with the receipt kept.",
    legalNote:
      " Every item gets a 2-year legal guarantee (kellékszavatosság) date, with its receipt kept.",
    noItems: (name: string) => `No items in ${name} yet.`,
  },
  warranty: {
    title: (name: string) => `${name}: warranties`,
    intro:
      "Items in this category with a guarantee date: running ones first, then the ones that have expired.",
    none: (name: string) => `No ${name} items with a guarantee yet.`,
    seeAll: (name: string) => `See all ${name}`,
    under: (n: number) => `${n} ${s(n, "item", "items")} under guarantee`,
    soonest: "Soonest expiry first.",
    allExpired: (name: string) => `Every guarantee in ${name} has expired.`,
    expiredCount: (n: number) => `${n} expired`,
    navNone: "No warranties yet",
    active: "Active",
    expired: "Expired",
    placeholder: "Search products…",
    searchLabel: "Search products under warranty",
    noMatch: "No matching products",
    countTitle: (n: number, expired: boolean) =>
      `${n} ${expired ? "expired" : "under guarantee"}`,
    navCountTitle: (active: number, expired: number) =>
      `${active} under guarantee, ${expired} expired`,
    expiredOn: (d: string) => `Expired ${d}`,
    kindShort: (type?: GuaranteeType | null, years?: number | null) =>
      type === "warranty"
        ? `Warranty ${years} yrs`
        : type === "extended"
          ? `Extended ${years} yrs`
          : "Legal guarantee",
    untilLower: (d: string) => `until ${d}`,
  },
  guarantee: {
    soonTitle: "Guarantee runs out soon",
    generic: "Guarantee",
    years: (n: number) => `${n} ${s(n, "yr", "yrs")}`,
    barExpired: "expired",
    daysLeft: (n: number) => `${n} ${s(n, "day", "days")} left`,
    monthsLeft: (n: number) => `${n} ${s(n, "month", "months")} left`,
    barLabel: "Guarantee time used",
    barTitle: (pct: number, left: string) => `${pct}% of the guarantee used, ${left}`,
    typesTitle: "Guarantee types in Hungary",
    here: (n: number) => `${capCount(n)} here`,
    typesNote:
      "A paid warranty bought at the till is read from the receipt and counted automatically. Only a free extra from the store or the manufacturer is entered by hand, with “Got a free extra warranty?” on the item.",
    productNote:
      "Product guarantee (termékszavatosság) against the manufacturer also lasts 2 years, from when it put the product on the market.",
  },
  settings: {
    alertTitle: "⚠️ Warranty alerts",
    alertText:
      "Items whose guarantee runs out within a month, or has used up 90% of its time, get a small ! next to the price.",
    alertEverywhere: "Show it on every list, not only under Warranties",
    title: "Settings",
    autoTitle: "⭐ Auto-starring",
    autoText:
      "Expensive items get a star automatically, so they show up under Starred. Turn it off to star only by hand.",
    autoOn: "Star items automatically from this amount",
    receiptAutoTitle: "⭐ Auto-starring receipts",
    receiptAutoText:
      "Receipts with a big total get a star automatically, so they show up under Starred. This is separate from the amount for single items. Turn it off to star receipts only by hand.",
    receiptAutoOn: "Star receipts automatically from this total",
    currencyTitle: "💱 Currency",
    currencyText:
      "Amounts across the app are shown in this currency, converted with live exchange rates.",
    appearanceTitle: "🌓 Appearance & language",
    appearanceText: "Choose light, dark, or follow your device, and the app's language.",
    dataTitle: "🗂️ Your data",
    light: "☀️ Light",
    dark: "🌙 Dark",
    system: "💻 System",
    language: "Language",
    from: "From",
    reset: (amount: string) => `Reset to ${amount}`,
    converter: "Converter",
    swap: "Swap currencies",
    loadingRates: "Loading rates…",
    liveRates: (date: string, eur: string, usd: string) =>
      `Live reference rates from Frankfurter, ${date}. 1 EUR = ${eur}, 1 USD = ${usd}.`,
    fallbackRates:
      "Could not reach the rate service; using approximate fallback rates.",
    saved: (n: number) =>
      `${n} ${s(n, "receipt", "receipts")} saved. Deleting also removes the uploaded files.`,
    deleteAll: "Delete all receipts",
  },
  savings: {
    title: "Savings check",
    overpaid: (amount: string) => `You overpaid ${amount}`,
    withSwaps: (amount: string) => `You could have saved ${amount}`,
    percentBase: (n: number, of: number, paid: string, pct: number) =>
      `${pct}% on the ${n} of ${of} grocery ${s(of, "line", "lines")} we could check (${paid} paid).`,
    cheaperAt: (chains: string) => `Cheaper at ${chains} today.`,
    yearlyOwn: (amount: string, n: number) =>
      `About ${amount} a year at this rate, from your ${n} checked receipts.`,
    yearlyWeekly: (amount: string) =>
      `About ${amount} a year if you shop like this once a week.`,
    swapToggle: "Include cheaper swaps",
    swapHint: (amount: string) =>
      `Swaps are different products in the same category, not like for like. Best swap on lines with no same-product saving: ${amount}.`,
    coverage: (compared: number, grocery: number, notListed: number, unsure: number) =>
      `Checked ${compared} of ${grocery} grocery ${s(grocery, "line", "lines")}.` +
      (notListed ? ` ${notListed} not in Árfigyelő (it tracks 161 basic categories, not beer, wine, snacks or soft drinks).` : "") +
      (unsure ? ` ${unsure} ${s(unsure, "match is", "matches are")} unsure and not counted.` : ""),
    thin: (chain: string) =>
      `Árfigyelő lists few ${chain} products, so some may be missing. That does not mean ${chain} does not sell them.`,
    stale: (data: string, receipt: string) =>
      `Compared with prices from ${data}; your receipt is from ${receipt}.`,
    source: (date: string | null) => `Prices: Árfigyelő, GVH${date ? `, data from ${date}` : ""}. Shown as "from" prices.`,
    empty: {
      nothing:
        "Nothing on this receipt is in Árfigyelő's list, so there is no saving to show. Árfigyelő covers basic groceries and drugstore items.",
      unsureOnly: "Confirm the matches to see savings.",
      allCheapest: "Good shop: nothing on this receipt is cheaper elsewhere today.",
      noMatches: "No grocery lines were looked up on this receipt, so there is nothing to compare.",
      foreignCurrency: "Árfigyelő prices are in HUF only, so this receipt cannot be checked.",
      noData: "Árfigyelő prices are not loaded on this server, so no savings check was made.",
      failed: "The savings check failed. The receipt can still be added.",
    },
    checking: "Comparing prices…",
    reason: {
      cheaper: (chain: string, price: string, paid: string, byUnit: boolean) =>
        `Same product at ${chain} from ${price}${byUnit ? " per unit" : ""} (you paid ${paid})`,
      cheapestAlready: "Cheapest already",
      goodPrice: "Good price: less than any listed price",
      onlyAt: (chain: string) => `Only listed at ${chain}`,
      notListed: "Not in Árfigyelő (it tracks 161 basic categories)",
      unsure: "Unsure match, not counted",
      noPrice: "No usable price in Árfigyelő",
      swap: (name: string, chain: string, unitPrice: string, unit: string) =>
        `Swap: ${name} (${chain}), from ${unitPrice} per ${unit}`,
      swapSave: (amount: string) => `saves ${amount}`,
      swaps: (n: number) => `${n} cheaper ${s(n, "swap", "swaps")}`,
    },
    yearlyLabel: "Per year",
    yearlyNone: "Not enough checked receipts yet",
    yearlyHint: (n: number) => `From the last 12 months, ${n} checked ${s(n, "receipt", "receipts")}, or one receipt times 52.`,
  },
  login: {
    title: "Log in",
    notBuilt: "Accounts are not built yet. The demo runs as a single user.",
    email: "Email",
    password: "Password",
    soon: "Log in (coming soon)",
  },
};

export type Dict = typeof en;

const hu: Dict = {
  nav: {
    home: "Főoldal",
    scan: "Blokk beolvasása",
    library: "Keresés a tárban",
    starred: "Csillagozott",
    warranties: "Garanciák",
    receipts: "Blokkok",
    allReceipts: "Összes blokk",
    settings: "Beállítások",
    login: "Bejelentkezés",
    openMenu: "Menü megnyitása",
    closeMenu: "Menü bezárása",
  },
  items: (n) => `${n} tétel`,
  sort: {
    label: "Rendezés",
    keys: { date: "Dátum", name: "Név", price: "Ár", store: "Bolt" },
    dirLabel: "Sorrend",
    flip: "Sorrend megfordítása",
    dir: {
      date: { desc: "Legújabb elöl", asc: "Legrégebbi elöl" },
      name: { asc: "A–Z", desc: "Z–A" },
      price: { desc: "Legdrágább elöl", asc: "Legolcsóbb elöl" },
      store: { asc: "A–Z", desc: "Z–A" },
    },
  },
  pager: {
    showing: (a, b, n) => (a === b ? `${a} / ${n}` : `${a}–${b} / ${n}`),
    perPage: "Oldalanként",
    nav: "Oldalak",
    prev: "Előző oldal",
    next: "Következő oldal",
    page: (n) => `${n}. oldal`,
  },
  itemsShort: (n) => `${capCount(n)} tétel`,
  overview: {
    heroTitle: "Fotózd le a blokkodat.",
    heroText:
      "Lásd kategóriánként, mire megy el a pénzed, és legyen kéznél minden garancia, csere és biztosítási igény.",
    scan: "Blokk beolvasása",
    sample: "Mintablokk kipróbálása",
    totalSpent: "Összes költés",
    itemsFromReceipts: (n, r) => `${n} tétel ${r} blokkról`,
    starredText: (n) =>
      `${n} csillagozott tétel minden kategóriából, megőrzött blokkal és garanciadátummal.`,
    open: "Megnyitás →",
  },
  scan: {
    title: "Blokk beolvasása",
    intro:
      "Fotózz le egy papírblokkot vagy tölts fel egy PDF számlát. A Gemini minden sort elolvas, és minden tételt kategóriába sorol.",
    choose: "Fotó vagy PDF kiválasztása",
    sample: "Mintablokk használata",
    sampleHint: "Válassz 4 kész blokk közül: nem kell fotó vagy API-kulcs",
    pickTitle: "Mintablokkok kiválasztása",
    pickText: "Válassz egyet vagy többet. Nem az AI olvassa be őket, egyből ellenőrzésre kerülnek, mintaként jelölve.",
    pickClose: "Bezárás hozzáadás nélkül",
    pickAdd: (n) => (n === 0 ? "Ellenőrzésre" : `${n} ellenőrzésre`),
    pickAll: "Mind kijelölése",
    pickNone: "Kijelölés törlése",
    reading: "A blokk beolvasása…",
    receiptAlt: "Blokk",
    sumOk: (n) => `✓ A ${n} sor összege egyezik a végösszeggel`,
    sumOff: (sum) => `⚠ A sorok összege ${sum}, nem egyezik a végösszeggel`,
    live: (model) => `Élőben olvasta: ${model}`,
    mock: "Minta: előre megadott válasz, nem az AI olvasta",
    editTitle: "Tételek szerkesztése",
    editText:
      "Javíts kategóriát, vagy törölj egy nem hozzád tartozó sort. A tétel a kategóriájával együtt átkerül a Fogyasztási cikkek vagy az Értéktárgyak közé, és a garanciadátuma is követi.",
    seeOverview: "Költések áttekintése →",
    reviewTitle: "Ellenőrizd a blokkot, mielőtt hozzáadod",
    reviewText: "Még semmi sincs elmentve. Add hozzá a költéseidhez, vagy utasítsd el.",
    accept: "✓ Blokk hozzáadása",
    reject: "✕ Elutasítás",
    accepted: "Blokk hozzáadva.",
    rejected: "Blokk elutasítva. Semmi sem lett elmentve.",
    acceptedNoDb: "A blokk ebben a böngészőben el lett mentve. A szerveren nem sikerült menteni.",
    scanAnother: "Újabb blokk beolvasása",
    openReceipt: "Blokk megnyitása →",
    remove: "Törlés",
    removeLabel: (name) => `${name} törlése`,
    noLines: "Nem maradt tétel. Utasítsd el a blokkot, vagy olvasd be újra.",
    chooseMany: "Fotók vagy PDF-ek kiválasztása",
    chooseHint: (n) => `Egyszerre többet is választhatsz, legfeljebb ${n}-et`,
    tooMany: (n, max) =>
      `${n} fájlt választottál. Csak az első ${max} kerül beolvasásra, a többit add hozzá egy újabb körben.`,
    pendingTitle: (n) => `Ellenőrzésre vár · ${n}`,
    addedTitle: (n) => `Hozzáadva · ${n}`,
    dismiss: "Elvetés",
    allChecked: "Minden blokk ellenőrizve.",
  },
  match: {
    checking: "A termékek keresése az Árfigyelőben…",
    source: (date: string | null) =>
      `Árfigyelő árak (GVH)${date ? `, ${date}-i adatok` : ""}.`,
    fuzzy: "Csak szöveges egyezés, AI-ellenőrzés nélkül (nincs GEMINI_API_KEY).",
    noData: "Az Árfigyelő árai nincsenek betöltve ezen a szerveren, így a termékek keresése elmaradt.",
    failed: "Az Árfigyelő-keresés nem sikerült. A blokk így is hozzáadható.",
    storeNotTracked: "Ez a bolt nem szerepel az Árfigyelőben; minden láncban kerestünk.",
    label: "Árfigyelő",
    none: "Nincs egyező termék",
    unsure: "bizonytalan",
    confidence: (pct: number) => `${pct}%-ban biztos`,
  },
  errors: {
    no_file: "Nincs feltöltött fájl.",
    too_large: "A fájl nagyobb 10 MB-nál.",
    bad_type: "Képet vagy PDF-et tölts fel.",
    no_key:
      "Nincs beállítva GEMINI_API_KEY. Add hozzá a .env.local fájlhoz, vagy próbáld ki a mintablokkot.",
    read_failed: "Nem sikerült beolvasni a blokkot.",
    generic: "Valami hiba történt.",
  },
  library: {
    title: "Keresés a tárban",
    intro:
      "Minden tétel minden blokkról, fogyasztási cikkekre és értéktárgyakra bontva. Csillagozz meg egy tételt, hogy a Csillagozott alatt újra megtaláld.",
    all: "Összes",
    placeholder: "Termékek vagy boltok keresése…",
    searchLabel: "Keresés a tárban",
    filterLabel: "Szűrő",
    noReceipts: "Még nincs blokk. Olvass be egyet, hogy megteljen a tár.",
    noStarred: "Még nincs csillagozott elem. Koppints a ☆ jelre egy tétel vagy blokk mellett.",
    noMatch: "Nincs találat.",
    receipts: "Blokkok",
    receiptsCount: (n) => `${n} blokk`,
    more: "További szűrők",
    expiring: "Hamarosan lejáró garancia",
    noExpiring: "Egyik garancia sem jár le hamarosan.",
    closeFilters: "Szűrők bezárása",
    removeFilter: (name) => `Szűrő eltávolítása: ${name}`,
    or: "vagy",
    and: "és",
    summary: (scope, narrow) =>
      [scope && `Megjelenítve: ${scope}`, narrow && `csak: ${narrow}`].filter(Boolean).join(", "),
  },
  item: {
    expired: (label, d) => `${label} lejárt: ${d}`,
    until: (d) => `eddig: ${d}`,
    paidFor: (name) => `Fizetős kiterjesztett jótállás ehhez: ${name}`,
    inclPaid: (y) => `benne +${y} év fizetős jótállás a blokkról`,
    freeAsk: "Kaptál ingyenes extra garanciát?",
    freeLabel: "Ingyenes extra a bolttól vagy a gyártótól (nem fizetős)",
    none: "nincs",
    star: "Csillagozás",
    unstar: "Csillag levétele",
    starItem: "Tétel csillagozása",
    unstarItem: "Csillag levétele a tételről",
    categoryOf: (name) => `${name} kategóriája`,
    autoStarred: "Az ára miatt automatikusan csillagozva",
    details: "Részletek",
    hideDetails: "Részletek elrejtése",
    hide: "Elrejtés",
    viewReceipt: "A mentett blokk megnyitása →",
    delete: "🗑️ Tétel törlése",
    deleteAsk: "Törlöd ezt a tételt a blokkjáról?",
    deleteYes: "Törlés",
    deleteNo: "Mégse",
  },
  ledger: {
    title: "Blokkok",
    intro:
      "Minden hozzáadott blokk, a legutóbbi vásárlással kezdve. Nyiss meg egyet az eredeti fájlért és a tételeiért.",
    count: (n) => `${n} blokk`,
    receiptsLabel: "Blokkok",
    spent: "Összes költés",
    overpaid: "Túlfizetés",
    overpaidNone: "Még nincs ellenőrizve",
    overpaidHint: (checked, n) =>
      checked === 0
        ? "Egy blokkot sem ellenőriztünk még az Árfigyelő árai alapján."
        : `${n} blokkból ${checked} ellenőrizve az Árfigyelő árai alapján.`,
    month: (label, n, total) => `${label} · ${n} blokk · ${total}`,
    mock: "Minta",
    mockTitle: "Előre megadott válasz, nem élő beolvasás",
    sampleTitle: "A mintablokk (nem valódi vásárlás)",
    sumOff: "A sorok összege nem egyezik",
    warranties: (n) => `🛡 ${n} garancia`,
    file: { photo: "Fotó", pdf: "PDF", sample: "Minta", none: "Nincs fájl" },
    actions: "Műveletek a blokkal",
    delete: "🗑️ Blokk törlése",
    deleteAsk: (n) => `Törlöd ezt a blokkot és a ${n} tételét?`,
    deleteYes: "Törlés",
    deleteNo: "Mégse",
    deleteFailed: "Itt törölve, de a szerveren lévő példányt nem sikerült törölni.",
    empty: "Még nincs blokk",
    scan: "📷 Blokk beolvasása",
    trySample: "Próbáld ki a mintablokkot",
    loading: "Blokkok betöltése…",
  },
  receipt: {
    title: "Mentett blokk",
    loading: "Blokk betöltése…",
    notFound: "Ez a blokk nincs az adatbázisban.",
    noFile:
      "Még azelőtt olvastad be, hogy a blokkok az adatbázisba kerültek, ezért az eredeti fájl nem érhető el.",
    original: "Eredeti blokk",
    openFile: "Az eredeti fájl megnyitása",
    items: "Tételek a blokkon",
    total: "Összesen",
    scanned: (d) => `Beolvasva: ${d}`,
    star: "Blokk csillagozása",
    unstar: "Blokk csillagának levétele",
  },
  category: {
    mandatoryNote:
      " A 10 000 Ft feletti tételek kötelező jótállást kapnak (2 vagy 3 év), az olcsóbbak 2 év kellékszavatosságot, a blokk megőrzésével.",
    legalNote:
      " Minden tétel 2 éves kellékszavatossági dátumot kap, a blokk megőrzésével.",
    noItems: (name) => `Még nincs tétel itt: ${name}.`,
  },
  warranty: {
    title: (name) => `${name}: garanciák`,
    intro:
      "A kategória garanciadátummal rendelkező tételei: előbb az érvényesek, aztán a lejártak.",
    none: (name) => `Még nincs szavatossággal rendelkező tétel itt: ${name}.`,
    seeAll: (name) => `${name}: minden tétel`,
    under: (n) => `${n} tétel szavatossággal`,
    soonest: "A leghamarabb lejárók elöl.",
    allExpired: (name) => `Itt minden szavatosság lejárt: ${name}.`,
    expiredCount: (n) => `${n} lejárt`,
    navNone: "Még nincs garancia",
    active: "Érvényes",
    expired: "Lejárt",
    placeholder: "Termékek keresése…",
    searchLabel: "Garanciális termékek keresése",
    noMatch: "Nincs ilyen termék",
    countTitle: (n, expired) => `${n} ${expired ? "lejárt" : "szavatossággal"}`,
    navCountTitle: (active, expired) => `${active} szavatossággal, ${expired} lejárt`,
    expiredOn: (d) => `Lejárt: ${d}`,
    kindShort: (type, years) =>
      type === "warranty"
        ? `Jótállás ${years} év`
        : type === "extended"
          ? `Kiterjesztett ${years} év`
          : "Kellékszavatosság",
    untilLower: (d) => `eddig: ${d}`,
  },
  guarantee: {
    soonTitle: "A garancia hamarosan lejár",
    generic: "Garancia",
    years: (n) => `${n} év`,
    barExpired: "lejárt",
    daysLeft: (n) => `még ${n} nap`,
    monthsLeft: (n) => `még ${n} hónap`,
    barLabel: "Eltelt garanciaidő",
    barTitle: (pct, left) => `A garanciaidő ${pct}%-a eltelt, ${left}`,
    typesTitle: "Garanciatípusok Magyarországon",
    here: (n) => `${capCount(n)} itt`,
    typesNote:
      "A kasszánál vásárolt fizetős jótállást a blokkról olvassuk be és automatikusan beszámítjuk. Csak a bolttól vagy gyártótól kapott ingyenes extrát kell kézzel megadni a tételnél, a „Kaptál ingyenes extra garanciát?” résznél.",
    productNote:
      "A gyártóval szembeni termékszavatosság szintén 2 évig tart, attól számítva, hogy a gyártó forgalomba hozta a terméket.",
  },
  settings: {
    alertTitle: "⚠️ Garancia-figyelmeztetés",
    alertText:
      "Ha egy tétel garanciája egy hónapon belül lejár, vagy az ideje 90%-a eltelt, kis ! jel kerül az ára mellé.",
    alertEverywhere: "Minden listán jelenjen meg, ne csak a Garanciák alatt",
    title: "Beállítások",
    autoTitle: "⭐ Automatikus csillagozás",
    autoText:
      "A drága tételek automatikusan csillagot kapnak, így a Csillagozott között jelennek meg. Kapcsold ki, ha csak kézzel csillagoznál.",
    autoOn: "Tételek automatikus csillagozása ettől az összegtől",
    receiptAutoTitle: "⭐ Blokkok automatikus csillagozása",
    receiptAutoText:
      "A nagy végösszegű blokkok automatikusan csillagot kapnak, így a Csillagozott között jelennek meg. Ez független az egyes tételekre megadott összegtől. Kapcsold ki, ha a blokkokat csak kézzel csillagoznád.",
    receiptAutoOn: "Blokkok automatikus csillagozása ettől a végösszegtől",
    currencyTitle: "💱 Pénznem",
    currencyText:
      "Az összegek ebben a pénznemben jelennek meg, élő árfolyamokkal átváltva.",
    appearanceTitle: "🌓 Megjelenés és nyelv",
    appearanceText: "Világos, sötét vagy az eszközöd szerinti téma, és az alkalmazás nyelve.",
    dataTitle: "🗂️ Adataid",
    light: "☀️ Világos",
    dark: "🌙 Sötét",
    system: "💻 Rendszer",
    language: "Nyelv",
    from: "Ettől",
    reset: (amount) => `Visszaállítás: ${amount}`,
    converter: "Átváltó",
    swap: "Pénznemek felcserélése",
    loadingRates: "Árfolyamok betöltése…",
    liveRates: (date, eur, usd) =>
      `Élő referencia-árfolyamok (Frankfurter), ${date}. 1 EUR = ${eur}, 1 USD = ${usd}.`,
    fallbackRates:
      "Az árfolyam-szolgáltatás nem érhető el; közelítő tartalék árfolyamokat használunk.",
    saved: (n) =>
      `${n} blokk mentve. A törlés a feltöltött fájlokat is eltávolítja.`,
    deleteAll: "Minden blokk törlése",
  },
  savings: {
    title: "Megtakarítás-ellenőrzés",
    overpaid: (amount) => `Ennyivel fizetett többet: ${amount}`,
    withSwaps: (amount) => `Ennyit spórolhatott volna: ${amount}`,
    percentBase: (n, of, paid, pct) =>
      `${pct}% azon a ${n} élelmiszertételen (a ${of}-ből), amelyet ellenőrizni tudtunk (${paid} kifizetve).`,
    cheaperAt: (chains) => `Ma olcsóbb itt: ${chains}.`,
    yearlyOwn: (amount, n) =>
      `Ezzel az ütemmel évente kb. ${amount}, az Ön ${n} ellenőrzött blokkja alapján.`,
    yearlyWeekly: (amount) =>
      `Évente kb. ${amount}, ha Ön hetente így vásárol.`,
    swapToggle: "Olcsóbb helyettesítők beszámítása",
    swapHint: (amount) =>
      `A helyettesítők ugyanabba a kategóriába tartozó, de más termékek, nem azonos minőség. A legjobb helyettesítő a megtakarítás nélküli tételeken: ${amount}.`,
    coverage: (compared, grocery, notListed, unsure) =>
      `${grocery} élelmiszertételből ${compared}-et ellenőriztünk.` +
      (notListed ? ` ${notListed} nincs az Árfigyelőben (161 alapvető kategóriát követ, sört, bort, snacket és üdítőt nem).` : "") +
      (unsure ? ` ${unsure} egyezés bizonytalan, ezeket nem számoltuk.` : ""),
    thin: (chain) =>
      `Az Árfigyelő kevés terméket listáz innen: ${chain}, ezért néhány hiányozhat. Ez nem jelenti, hogy ott nem árulják őket.`,
    stale: (data, receipt) =>
      `Az árakat a következő napi adatokkal vetettük össze: ${data}. Az Ön blokkjának dátuma: ${receipt}.`,
    source: (date) => `Árak: Árfigyelő, GVH${date ? `, ${date}-i adatok` : ""}. „Tól” árakként jelennek meg.`,
    empty: {
      nothing:
        "Ezen a blokkon semmi sincs az Árfigyelő listájában, ezért nincs mit megtakarítani. Az Árfigyelő alapvető élelmiszereket és drogériai termékeket követ.",
      unsureOnly: "Erősítse meg az egyezéseket a megtakarítás megtekintéséhez.",
      allCheapest: "Jó vásárlás: ezen a blokkon ma semmi sem olcsóbb máshol.",
      noMatches: "Ezen a blokkon nem kerestünk élelmiszertételt, így nincs mit összehasonlítani.",
      foreignCurrency: "Az Árfigyelő árai csak forintban vannak, ezért ez a blokk nem ellenőrizhető.",
      noData: "Az Árfigyelő árai nincsenek betöltve ezen a szerveren, így a megtakarítás-ellenőrzés elmaradt.",
      failed: "A megtakarítás-ellenőrzés nem sikerült. A blokk így is hozzáadható.",
    },
    checking: "Árak összehasonlítása…",
    reason: {
      cheaper: (chain, price, paid, byUnit) =>
        `Ugyanez a termék: ${chain}, ${byUnit ? "egységár, " : ""}kezdőár: ${price} (kifizetve: ${paid})`,
      cheapestAlready: "Már a legolcsóbb",
      goodPrice: "Jó ár: kevesebb, mint bármelyik listázott ár",
      onlyAt: (chain) => `Csak itt listázott: ${chain}`,
      notListed: "Nincs az Árfigyelőben (161 alapvető kategóriát követ)",
      unsure: "Bizonytalan egyezés, nem számoltuk",
      noPrice: "Nincs használható ár az Árfigyelőben",
      swap: (name, chain, unitPrice, unit) =>
        `Helyettesítő: ${name} (${chain}), kezdőár: ${unitPrice} / ${unit}`,
      swapSave: (amount) => `${amount} megtakarítás`,
      swaps: (n) => `${n} olcsóbb helyettesítő`,
    },
    yearlyLabel: "Évente",
    yearlyNone: "Még kevés az ellenőrzött blokk",
    yearlyHint: (n) => `Az elmúlt 12 hónap ${n} ellenőrzött blokkjából, vagy egy blokk 52-szerese.`,
  },
  login: {
    title: "Bejelentkezés",
    notBuilt: "A fiókok még nem készültek el. A demó egyetlen felhasználóval fut.",
    email: "E-mail",
    password: "Jelszó",
    soon: "Bejelentkezés (hamarosan)",
  },
};

export const dict: Record<Lang, Dict> = { en, hu };

// ---- Categories and groups ----
// English lives in categories.ts (Gemini's hints are English too);
// these are the Hungarian names shown in Hungarian mode.
const huCategories: Record<string, { name: string; tagline: string; examples: string[] }> = {
  groceries: { name: "Élelmiszer", tagline: "Ételek és mindennapi italok.", examples: ["Tej", "Kenyér", "Gyümölcs", "Sajt"] },
  drugstore: { name: "Drogéria és egészség", tagline: "Tisztálkodószerek, tisztítószerek, gyógyszerek és vitaminok.", examples: ["Sampon", "Mosószer", "Vitaminok", "Fájdalomcsillapító"] },
  pets: { name: "Háziállat", tagline: "Állateledel és kiegészítők.", examples: ["Kutyatáp", "Macskaalom", "Póráz", "Kutyafekhely"] },
  other: { name: "Egyéb", tagline: "Minden más.", examples: ["Ajándékkártya", "Betétdíj", "Üzemanyag"] },
  tech: { name: "Elektronika és háztartási gépek", tagline: "Telefonok, laptopok, tévék és háztartási gépek.", examples: ["Telefon", "Laptop", "Tévé", "Mosógép"] },
  home: { name: "Otthon, barkács és autó", tagline: "Bútorok, szerszámok, kert és autós alkatrészek.", examples: ["Kanapé", "Lámpa", "Fúrógép", "Gumiabroncs"] },
  sports: { name: "Sport és szabadidő", tagline: "Kerékpárok, edzőeszközök és kemping.", examples: ["E-bike", "Futóóra", "Sátor", "Súlyzók"] },
  fashion: { name: "Divat", tagline: "Cipők, ruhák, táskák és kiegészítők.", examples: ["Sportcipő", "Kabát", "Táska", "Óra"] },
  entertainment: { name: "Játék, könyv és média", tagline: "Játékok, babafelszerelés, konzolok, könyvek és zene.", examples: ["LEGO", "Konzol", "Könyvek", "Babakocsi"] },
  collectibles: { name: "Gyűjtemény", tagline: "Évjáratos bor, érlelt whisky és más értéktárgyak.", examples: ["Évjáratos bor", "18 éves whisky", "Konyak", "Műalkotás"] },
};

const huGroups: Record<GroupId, { name: string; tagline: string }> = {
  consumable: { name: "Fogyasztási cikkek", tagline: "Élelmiszer és mindennapi, elhasználódó dolgok." },
  valuable: { name: "Értéktárgyak", tagline: "Megtartott dolgok, 2 év szavatossággal." },
};

export function categoryText(c: Category, lang: Lang) {
  const hu = lang === "hu" ? huCategories[c.slug] : undefined;
  return hu ?? { name: c.name, tagline: c.tagline, examples: c.examples };
}

export function groupText(
  g: { id: GroupId; name: string; tagline: string },
  lang: Lang,
) {
  return lang === "hu" ? huGroups[g.id] : { name: g.name, tagline: g.tagline };
}

// ---- Receipt items ----
// English: Gemini's English name. Hungarian: its Hungarian name, or the
// printed text for receipts saved before Hungarian names existed.
export function itemName(
  line: { productName: string; productNameHu?: string; rawName: string },
  lang: Lang,
) {
  return lang === "hu" ? line.productNameHu || line.rawName : line.productName;
}

// ---- Dates ----
// Receipt dates are YYYY-MM-DD; anything else is shown as it is.
export function fmtDate(iso: string, lang: Lang) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return new Intl.DateTimeFormat(lang === "hu" ? "hu-HU" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}
