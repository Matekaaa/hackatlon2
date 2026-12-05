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
    recalls: "Recalls",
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
    sampleHint: "Pick from 5 ready-made receipts: no photo or API key needed",
    pickTitle: "Choose sample receipts",
    pickText: "Pick one or more. They skip the AI and go straight to checking, marked as samples.",
    pickClose: "Close without adding",
    pickAdd: (n: number) => (n === 0 ? "Add to check" : `Add ${n} to check`),
    pickAll: "Select all",
    pickNone: "Clear selection",
    reading: "Reading the receipt…",
    receiptAlt: "Receipt",
    sumOff: (sum: string) => `⚠ Lines add up to ${sum}, not the total`,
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
    // Idea #14: the same receipt (store, date, total) was added before.
    dupSaved: (when: string) => `You already uploaded this receipt on ${when}.`,
    dupBatch: "This receipt is in this upload twice.",
    dupText: "Replace the saved copy with this one (your category fixes are kept), or skip it.",
    dupBatchText: "Add only one of them, or skip this one.",
    dupReplace: "↻ Replace",
    dupSkip: "Skip",
    skipped: "Duplicate skipped. Nothing was saved.",
    replaced: "Receipt replaced. The old copy is gone.",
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
  gmail: {
    card: "Import from Gmail",
    cardHint: "Order emails and PDF invoices, read-only",
    title: "Import e-receipts from Gmail",
    privacy:
      "Read-only: AfterBuy can search and read your emails, never send, change or delete them. Only the emails you pick are read by the AI. Access ends when you close this tab.",
    notSetUp:
      "Gmail import is not set up on this server yet: GOOGLE_CLIENT_ID is missing (see the README).",
    connect: "Connect Gmail (read-only)",
    connecting: "Waiting for Google sign-in…",
    searching: "Looking for order and receipt emails…",
    importing: "Downloading the chosen emails…",
    none: "No order or receipt emails found from the last year.",
    found: (n: number, max: number) =>
      `${n} ${s(n, "email", "emails")} found. Pick up to ${max} to read.`,
    pdf: (n: number) => (n === 1 ? "PDF" : `${n} PDFs`),
    body: "email text",
    imported: "imported before",
    read: (n: number) => (n === 0 ? "Read selected" : `Read ${n} selected`),
    refresh: "Search again",
    disconnect: "Disconnect",
    close: "Close",
    errors: {
      denied: "Gmail access was not given.",
      expired: "The Gmail sign-in expired. Connect again.",
      failed: "Gmail could not be read.",
    },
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
    similar: (cat: string) => `No exact product, so it's compared with similar products (${cat})`,
    unsure: "unsure",
    confidence: (pct: number) => `${pct}% sure`,
    // F4: one-tap check of an unsure match.
    ask: "Which product is this? Tap the right one:",
    noneOfThese: "None of these",
    from: (price: string) => `from ${price}`,
    confirmed: "✓ Confirmed by you",
    confirmedNone: "You said none of these match",
    change: "Change",
    loose: "sold by the kilo",
    sameAsAbove: "Your answer above applies here too.",
  },
  errors: {
    no_file: "No file uploaded.",
    too_large: "File is larger than 4 MB. Try a smaller photo or PDF.",
    timeout: "Reading the receipt took too long. Try again.",
    bad_type: "Upload an image or a PDF.",
    no_key:
      "GEMINI_API_KEY is not set. Add it to .env.local, or try the sample receipt.",
    read_failed: "Could not read the receipt.",
    quota: "The daily AI quota is used up, so this receipt cannot be read today. Try again tomorrow, or use the sample receipt.",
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
    autoStarredSoon: "Starred automatically: its guarantee runs out soon",
    details: "Show details",
    hideDetails: "Hide details",
    hide: "Hide",
    viewReceipt: "Open the saved receipt →",
    delete: "🗑️ Delete item",
    deleteAsk: "Delete this item from its receipt?",
    deleteYes: "Delete",
    deleteNo: "Cancel",
    open: (name: string) => `Open ${name}`,
    back: (name: string) => `← ${name}`,
    unsaved: "You have unsaved changes.",
    save: "Save changes",
    discard: "Discard",
    saved: "Saved.",
    gone: "This item is not in your receipts anymore.",
    photoNow: "Photos are saved straight away.",
  },
  twin: {
    title: "Digital twin",
    kindLabel: (name: string) => `Kind of ${name}`,
    kind: { consumable: "🛒 Consumable (used up)", durable: "💎 Valuable (digital twin)", collectible: "💎 Valuable (collectible)" },
    whyUser: "Set by you",
    whyVintage: (y: number) => `Collectible: vintage ${y}`,
    whyAge: (n: number) => `Collectible: aged ${n} years`,
    whyPrice: (amount: string) => `Collectible: over ${amount} a bottle`,
    whyCategory: "Collectible: filed under Collectibles",
    whyIm: (n: number, name: string) => `Kept item: on the IM list as ${n}. ${name}`,
    whyNotIm: "Kept item: not on the IM list (legal guarantee only)",
    whyEstimated: "Kept item (guarantee estimated from the category)",
    whyConsumable: "Used up: no twin, compared with Árfigyelő prices",
    whyNotProduct: "Not a product: no twin",
    price: "Price",
    store: "Store",
    bought: "Bought",
    delivered: "Delivered",
    addDelivery: "Bought online? Add the delivery date",
    deliveryLabel: "Delivery date",
    edit: "edit",
    clear: "Remove",
    receipt: "Receipt",
    receiptAlt: "Saved receipt",
    photo: "Product photo",
    photoAdd: "📷 Add a photo",
    photoReplace: "Replace",
    photoRemove: "Remove",
    photoAlt: (name: string) => `Photo of ${name}`,
    photoWhy: "A photo of the item and its serial number helps with insurance and warranty claims.",
    photoFailed: "The photo could not be saved.",
    photoNoServer: "Save the receipt first to add a photo.",
    warrantyUntil: (d: string) => `Mandatory warranty (jótállás) ends ${d}`,
    legalUntil: (d: string) => `Legal guarantee (kellékszavatosság) ends ${d}`,
    extendedUntil: (d: string) => `Extended warranty ends ${d}`,
    imOn: (n: number, name: string) => `On the IM list: ${n}. ${name}`,
    imNot: "Not on the IM list",
    imEstimated: "estimated from the category",
    fromDelivery: (d: string) => `from delivery, ${d}`,
    fromPurchase: "from purchase",
    usedNote: "Used item: the seller may shorten it to 1 year for used goods; check your receipt or contract. No mandatory warranty.",
    usedLabel: "Used item",
    usedOn: "☑ Used item",
    usedOff: "☐ Used item",
    proofTitle: "Proof of ownership and value",
    proofText: "Keep the receipt and a photo of the bottle: they prove you own it and what it cost, for insurance or a theft report.",
    proofVintage: (y: number) => `Vintage ${y}`,
    proofAge: (n: number) => `Aged ${n} years`,
    proofPaid: (amount: string) => `Paid ${amount}`,
    claim: "🛠️ Something wrong with it?",
    stolen: "🛠️ Stolen or damaged?",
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
  calendar: {
    add: "📅 Add to calendar",
    addTitle:
      "Download a calendar event for the day this guarantee ends, with reminders a month and a week before",
    google: "Google Calendar",
    googleTitle: "Open in Google Calendar (without reminders)",
    addAll: (n: number) => `📅 Add ${n} to calendar`,
    pick: "📅 Add to calendar…",
    pickTitle: "Choose which guarantees to add to your calendar",
    cancel: "Cancel",
    selectAll: "Select all",
    selectStarred: "Select starred only",
    selectNone: "Unselect all",
    selected: (n: number) => `${n} selected`,
    addAllTitle:
      "One calendar file with the selected guarantees, each with reminders a month and a week before",
    event: (name: string) => `Guarantee ends: ${name}`,
    reminder: (name: string) => `The guarantee on ${name} ends soon`,
    bought: (store: string, date: string) => `Bought at ${store} on ${date}.`,
    type: (label: string) => `Guarantee: ${label}.`,
    keep: "Keep the receipt: you need it to make a claim. Check the item before this day and report any fault to the store.",
    file: "guarantee",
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
    autoSoon: "Also star items whose guarantee runs out within a month",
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
      `${n} ${s(n, "receipt", "receipts")} saved. Deleting also removes the uploaded files and product photos.`,
    deleteAll: "Delete all receipts",
    collectTitle: "🍷 Collectibles",
    collectText:
      "A wine or spirit becomes a collectible (a digital twin with proof of value) with an age statement of 10+ years, a vintage at least 5 years old, or from this price per bottle. Changing it re-sorts saved items at once.",
    collectFrom: "Treat a bottle as a collectible from",
  },
  savings: {
    title: "Savings check",
    headline: (chain: string, amount: string) => `Shopping at ${chain} would have saved you ${amount}`,
    basis: (pct: number, paid: string, cost: string, lines: number, of: number) =>
      `Based on the ${lines} of your ${of} priced ${s(of, "product", "products")} it lists: about ${cost} there instead of ${paid} (${pct}% less).`,
    yearlyOwn: (amount: string, n: number) =>
      `About ${amount} a year at this rate, from your ${n} checked receipts.`,
    yearlyWeekly: (amount: string) =>
      `About ${amount} a year if you shop like this once a week.`,
    thin: (chain: string) =>
      `Árfigyelő lists few ${chain} products, so a cheaper basket may be missing from this comparison.`,
    stale: (data: string, receipt: string) =>
      `Compared with prices from ${data}; your receipt is from ${receipt}.`,
    source: (date: string | null) => `Prices: Árfigyelő, GVH${date ? `, data from ${date}` : ""}. Shown as "from" prices.`,
    empty: {
      nothing: "No other retailer lists the products on this receipt in Árfigyelő, so there is no basket to compare.",
      unsureOnly: "Confirm the matches to see savings.",
      allCheapest: "Good shop: no other retailer would have made this basket cheaper today.",
      noMatches: "No grocery lines were looked up on this receipt, so there is nothing to compare.",
      foreignCurrency: "Árfigyelő prices are in HUF only, so this receipt cannot be checked.",
      noData: "Árfigyelő prices are not loaded on this server, so no savings check was made.",
      failed: "The savings check failed. The receipt can still be added.",
    },
    saveTitle: (chain: string) => `Items you can save on at ${chain}`,
    saveRow: (amount: string) => `save ${amount}`,
    saveDearer: (n: number) => `${n} other ${n === 1 ? "item is" : "items are"} dearer or the same there; the total above already counts them.`,
    // "389 Ft → 315 Ft": what you paid, then the price there.
    arrowTitle: (paid: string, cost: string, chain: string) => `You paid ${paid}; at ${chain} from ${cost}`,
    similarMark: "≈ similar product, not the exact same one",
    lineCheaper: (cost: string, chain: string) => `→ ${cost} at ${chain}`,
    howTitle: "How this was priced",
    howSame: (name: string) => `Same product: ${name}`,
    howEquivalent: (name: string) => `Equivalent product: ${name}`,
    howWeb: (name: string) => `Web price, not Árfigyelő: ${name}`,
    howCost: (paid: string, cost: string) => `you paid ${paid}, there about ${cost}`,
    webNote: "Web prices are indicative shelf prices from retailer websites, not Árfigyelő data.",
    webDate: (date: string) => `checked ${date}`,
    checking: "Comparing prices…",
    yearlyLabel: "Per year",
    yearlyNone: "Not enough checked receipts yet",
    yearlyHint: (n: number) => `From the last 12 months, ${n} checked ${s(n, "receipt", "receipts")}, or one receipt times 52.`,
  },
  claim: {
    button: "Something wrong with it? Get help",
    navHelp: "Something broke? Get help",
    bannerTitle: "Something broke, or want to return something?",
    bannerText: "Find out what you're entitled to and get a ready-to-send letter in a minute.",
    bannerCta: "Get help →",
    helpTitle: "Get help with a purchase",
    helpIntro:
      "Pick the item and answer a few quick questions. You'll see what you're entitled to under Hungarian consumer rules, what to do next, and a ready-to-send letter.",
    helpCases: [
      "🔧 It's faulty or stopped working",
      "💥 It got damaged in an accident",
      "🕵️ It was stolen",
      "↩️ You want to return it",
    ],
    pickTitle: "Which item is it about?",
    showAll: "Show all items",
    pickSearch: "Search your items…",
    pickEmpty: "No items with a guarantee yet. Scan a receipt and they'll show up here.",
    pickNoMatch: "No matching items.",
    pickUntil: (d: string) => `guarantee until ${d}`,
    pickExpired: (d: string) => `guarantee ended ${d}`,
    pickAnother: "Choose another item",
    letterLang: "Letter language:",
    letterLangHint: "Shops in Hungary may respond faster to Hungarian.",
    title: "Claim assistant",
    intro:
      "Answer a few quick questions. You'll see what you're entitled to under Hungarian consumer rules, what to do next, and a ready-to-send letter.",
    loading: "Loading your receipts…",
    notFound: "This item could not be found. It may have been deleted.",
    daysSince: (n: number) =>
      n <= 0 ? "bought today" : `bought ${n} ${s(n, "day", "days")} ago`,
    qCause: "What best describes the problem?",
    cause: {
      fault: "It's faulty / stopped working",
      accident: "Accident (dropped, liquid…)",
      theft: "It was stolen",
      changed_mind: "Nothing's wrong, I want to return it",
    },
    qWhat: "What happened?",
    qWhatHint: "A sentence or two is enough. It goes into the letter.",
    qWhatPlaceholder: "e.g. The screen stays black when I turn it on.",
    qChannel: "Where did you buy it?",
    channel: { store: "In a shop", online: "Online" },
    qWish: "What would you like?",
    wish: { repair: "Repair", replace: "Replacement", refund: "Money back", unsure: "Not sure" },
    qRepairs: "Has this fault been repaired before?",
    repairs: (n: number) => (n === 0 ? "No" : n >= 3 ? "3 times or more" : `${n}×`),
    qCard: "Do you have the warranty card (jótállási jegy)?",
    qCardHint:
      "From 50,000 Ft the shop should have given you one, on paper or electronically. No card is not a dealbreaker.",
    card: { have: "Yes", missing: "No / lost it", unsure: "Not sure" },
    qUnused: "Is it unused and in its packaging?",
    yes: "Yes",
    no: "No",
    submit: "Get help",
    route: {
      withdrawal: {
        title: "You can return it without a reason",
        text: "You bought it online and you're within 14 days, so you can withdraw from the purchase. No reason needed.",
      },
      swap: {
        title: "The shop must replace it",
        text: "It's covered by the mandatory warranty and you're within 3 working days of buying it, so the shop has to give you a new one, not repair it.",
      },
      warranty: {
        title: "Mandatory warranty claim (kötelező jótállás)",
        text: "The shop must repair or replace it. If they refuse, they have to prove the fault was your doing.",
      },
      legal: {
        title: "Legal guarantee claim (kellékszavatosság)",
        text: "Every product comes with a 2-year legal guarantee. The shop must repair or replace a faulty item.",
      },
      extended: {
        title: "Extended warranty claim",
        text: "The statutory years are over, but you have extra warranty years. They follow their own terms.",
      },
      insurance: {
        title: "This is a case for insurance",
        text: "Warranties cover faults, not accidents or theft. Your home or device insurance may pay, and the saved receipt proves ownership and value.",
      },
      store_policy: {
        title: "A return is up to the shop",
        text: "In a shop there's no legal right to return something that works. Many shops still take items back, so it's worth asking.",
      },
      expired: {
        title: "The guarantee has ended",
        text: "There's no legal claim left, but a goodwill request or the manufacturer may still help.",
      },
    },
    sellerProves: "The shop has to prove you caused the fault, not the other way round.",
    stronger: "You can ask for a replacement or your money back straight away.",
    checkTitle: "Does this match your answer?",
    again: "Change answers",
    deadlinesTitle: "Deadlines",
    deadline: {
      withdrawal: "Return without a reason (online, 14 days)",
      swap: "Shop must replace, not repair (3 working days)",
      presumption: "Shop must prove the fault wasn't there at purchase",
      statutory: "Statutory warranty ends (the extra years follow)",
      guarantee: "All cover ends",
    },
    inDays: (n: number) =>
      n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`,
    stepsTitle: "Next steps",
    steps: {
      withdrawal_notify:
        "Tell the webshop in writing that you are withdrawing (the letter below works), before the 14 days are up.",
      withdrawal_send_back:
        "Send the item back within 14 days of telling them. You may have to pay the return postage.",
      withdrawal_refund:
        "They must refund the price, including standard delivery, within 14 days of your notice. They may wait until the item arrives back.",
      withdrawal_used:
        "If you used it more than needed to try it, they can deduct for the loss in value.",
      store_ask_policy:
        "Ask the shop about its return policy. Many chains take items back within 14–30 days, but it's their choice, not your right.",
      store_bring_unused: "Bring it unused, in its original packaging, with the receipt.",
      swap_go_now: "Go back to the shop before the deadline and ask for a replacement.",
      swap_refuse_repair:
        "If they offer a repair instead, you can say no: within 3 working days they must replace it.",
      claim_go:
        "Take it back to the shop where you bought it (or the service centre named on the warranty card).",
      claim_record: "Ask for a written record (jegyzőkönyv) of your claim and keep your copy.",
      claim_repair_first:
        "The shop will usually repair or replace it first. A refund or price cut comes only if that fails.",
      claim_30_days: "If the repair isn't done within 30 days, you can ask for a replacement.",
      claim_reasonable:
        "The repair should be done within a reasonable time. If it isn't, you can ask for a price cut or your money back.",
      claim_repairs_refund:
        "It has already been repaired 3 times, so you can ask for a replacement or your money back.",
      legal_show_fault:
        "It's been over a year, so you'll need to show the fault was there at purchase, for example with a repair shop's written opinion.",
      extended_terms:
        "The statutory years are over, so you're in the extended warranty. Its own contract says where to claim and what's covered.",
      theft_police: "Report the theft to the police and note the case number.",
      insurance_check:
        "Check whether your home or device insurance covers this (your policy says, or ask the insurer).",
      insurance_claim:
        "Report it to the insurer. The receipt proves you owned the item and what it cost.",
      insurance_not_guarantee:
        "Warranty and legal guarantee don't cover accidents or theft, so the shop isn't obliged here.",
      expired_ask_goodwill:
        "Ask the shop for a goodwill repair or discount. It's not your right, but it often works.",
      expired_manufacturer:
        "Check the manufacturer's website: some give longer warranties than the law.",
      expired_repair_shop: "Get a quote from an independent repair shop.",
    },
    docsTitle: "Bring with you",
    docs: {
      receipt: "The receipt (saved here, so a faded paper copy is no problem)",
      item: "The item itself",
      photos: "Photos of the problem",
      order: "The order confirmation and order number",
      packaging: "The original packaging",
      value: "Proof of value (the receipt does this)",
      card: "The warranty card",
      card_missing: "No warranty card? The receipt still proves the purchase. The letter mentions this.",
    },
    openReceipt: "Open the saved receipt",
    letterTitle: "Your letter",
    letterHint:
      "Fill in the [brackets], then email or print it, or show it at the counter. You can edit it here.",
    copy: "Copy",
    copied: "Copied ✓",
    download: "Download",
    writing: "Gemini is polishing the letter…",
    byGemini: (m: string) =>
      `Wording polished by ${m}. The route, rights and deadlines come from the app's rules, not the AI.`,
    byTemplate:
      "Template letter (no GEMINI_API_KEY, or Gemini was unavailable). The app's rules filled it in, and your description is copied as you typed it, so write it in the letter's language.",
    disclaimer:
      "General guidance on Hungarian consumer rules, not legal advice. Public holidays can push deadlines back a day or two.",
  },
  recalls: {
    title: "Product recalls",
    intro:
      "Your products are compared with the EU Safety Gate alerts on dangerous products, by brand, model number and barcode. No AI is used, and the list is downloaded once a day.",
    cardTitle: (n: number) =>
      n === 1 ? "1 of your products was recalled" : `${n} of your products were recalled`,
    cardText: "Stop using it and check the official notice.",
    details: "See details →",
    none: (n: number) => `No recall found among your ${n} ${s(n, "product", "products")}.`,
    empty: "Add a receipt first: your products will be checked here.",
    checking: "Checking…",
    checkNow: "Check now",
    failed: "The check failed. Try again later.",
    source: "Source: EU Safety Gate",
    status: (alerts: number, weeks: number, when: string) =>
      weeks
        ? `${alerts} alerts from the last ${weeks} weekly reports, downloaded ${when}.`
        : "The live list could not be downloaded yet; only built-in alerts are checked.",
    bought: (store: string, date: string) => `Bought at ${store} on ${date}`,
    alertFor: "Alert",
    model: "Model",
    barcode: "Barcode",
    batch: "Batch",
    risk: "Risk",
    danger: "What is wrong",
    measures: "Measures",
    official: "Official notice ↗",
    reason: {
      barcode: "Same barcode",
      model: "Same brand and model number",
      name: "Same brand and product name",
    } as Record<"barcode" | "model" | "name", string>,
    unsure: "Matched by text: check the model and batch on your product.",
    dismiss: "Not mine, hide",
    hidden: (n: number) => `${n} hidden`,
    showHidden: "Show again",
  },
  priceDrops: {
    cardTitle: (n: number) =>
      n === 1 ? "1 thing you bought got cheaper" : `${n} things you bought got cheaper`,
    cardText: "Bought in the last 30 days and sold for less now. You may get the difference back.",
    paidNow: (paid: string, now: string, chain: string) => `You paid ${paid}, now ${now} at ${chain}`,
    saving: (amount: string, pct: number) => `−${amount} (−${pct}%)`,
    elsewhere: (chain: string, price: string) => `Even cheaper at ${chain}: ${price}`,
    returnOnline: (days: number) =>
      `Online order: you can still withdraw for ${days} more ${s(days, "day", "days")} without giving a reason, then buy it again for less.`,
    askStore: (chain: string) =>
      `Ask ${chain} to refund the difference: show this receipt and the current price. Many shops have a price guarantee.`,
    demo: "Demo price (sample receipt)",
    source: (date: string) => `Same product, same chain. Prices: Árfigyelő, ${date}.`,
    dismiss: "Hide",
    openReceipt: "Receipt →",
    followed: "⭐ watched",
    notifyTitle: (name: string, saving: string) => `📉 Cheaper now: ${name} ${saving}`,
    notifyAsk: "🔔 Notify me",
    watch: "👁 Watch price",
    watching: "👁 Watching price ✓",
    watchStarred: "⭐ Starred: price watched",
    settingsTitle: "Price drop alerts",
    settingsText:
      "Starred items and the ones you set to “Watch price” are checked against today's prices (Árfigyelő), even after 30 days. When one gets cheaper than you paid, you get a notification.",
    notifyLabel: "Send a notification when a watched item gets cheaper",
    notifyBlocked: "Notifications are blocked for this site. Allow them in the browser's site settings.",
    notifyUnsupported: "This browser cannot show notifications.",
    notifyLimit:
      "Notifications come while AfterBuy is open in a tab or installed as an app. Alerts with the app fully closed would need a server, which the demo does not have yet.",
    notifyTest: "Send a test",
    testTitle: "📉 AfterBuy price alerts are on",
    testBody: "You'll get a message like this when a watched item gets cheaper.",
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
    recalls: "Visszahívások",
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
    sampleHint: "Válassz 5 kész blokk közül: nem kell fotó vagy API-kulcs",
    pickTitle: "Mintablokkok kiválasztása",
    pickText: "Válassz egyet vagy többet. Nem az AI olvassa be őket, egyből ellenőrzésre kerülnek, mintaként jelölve.",
    pickClose: "Bezárás hozzáadás nélkül",
    pickAdd: (n) => (n === 0 ? "Ellenőrzésre" : `${n} ellenőrzésre`),
    pickAll: "Mind kijelölése",
    pickNone: "Kijelölés törlése",
    reading: "A blokk beolvasása…",
    receiptAlt: "Blokk",
    sumOff: (sum) => `⚠ A sorok összege ${sum}, nem egyezik a végösszeggel`,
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
    dupSaved: (when) => `Ezt a blokkot már feltöltötted ${when}.`,
    dupBatch: "Ez a blokk kétszer szerepel ebben a feltöltésben.",
    dupText: "Lecserélheted a mentett példányt erre (a kategóriajavításaid megmaradnak), vagy kihagyhatod.",
    dupBatchText: "Csak az egyiket add hozzá, ezt pedig hagyd ki.",
    dupReplace: "↻ Lecserélés",
    dupSkip: "Kihagyás",
    skipped: "Duplikált blokk kihagyva. Semmi sem lett elmentve.",
    replaced: "Blokk lecserélve. A régi példány törölve.",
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
  gmail: {
    card: "Importálás Gmailből",
    cardHint: "Rendelési e-mailek és PDF számlák, csak olvasásra",
    title: "E-blokkok importálása Gmailből",
    privacy:
      "Csak olvasás: az AfterBuy keresni és olvasni tudja a leveleidet, küldeni, módosítani vagy törölni soha. Az AI csak a kiválasztott leveleket olvassa el. A hozzáférés a lap bezárásával megszűnik.",
    notSetUp:
      "A Gmail-import még nincs beállítva ezen a szerveren: hiányzik a GOOGLE_CLIENT_ID (lásd a README-t).",
    connect: "Gmail összekapcsolása (csak olvasás)",
    connecting: "Várakozás a Google bejelentkezésre…",
    searching: "Rendelési és számlás levelek keresése…",
    importing: "A kiválasztott levelek letöltése…",
    none: "Nem találtam rendelési vagy számlás levelet az elmúlt egy évből.",
    found: (n: number, max: number) => `${n} levelet találtam. Legfeljebb ${max} olvasható be egyszerre.`,
    pdf: (n: number) => (n === 1 ? "PDF" : `${n} PDF`),
    body: "levélszöveg",
    imported: "már importálva",
    read: (n: number) => (n === 0 ? "Kiválasztottak beolvasása" : `${n} kiválasztott beolvasása`),
    refresh: "Újrakeresés",
    disconnect: "Leválasztás",
    close: "Bezárás",
    errors: {
      denied: "Nem kaptunk hozzáférést a Gmailhez.",
      expired: "A Gmail bejelentkezés lejárt. Kapcsold össze újra.",
      failed: "Nem sikerült olvasni a Gmailt.",
    },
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
    similar: (cat) => `Nincs pontos egyezés, ezért hasonló termékekkel hasonlítjuk össze (${cat})`,
    unsure: "bizonytalan",
    confidence: (pct: number) => `${pct}%-ban biztos`,
    ask: "Melyik termék ez? Koppintson a megfelelőre:",
    noneOfThese: "Egyik sem",
    from: (price) => `${price}-tól`,
    confirmed: "✓ Ön megerősítette",
    confirmedNone: "Ön szerint egyik sem egyezik",
    change: "Módosítás",
    loose: "kilóra mérve",
    sameAsAbove: "A fenti válasza erre is érvényes.",
  },
  errors: {
    no_file: "Nincs feltöltött fájl.",
    too_large: "A fájl nagyobb 4 MB-nál. Próbálj kisebb fotót vagy PDF-et.",
    timeout: "A blokk beolvasása túl sokáig tartott. Próbáld újra.",
    bad_type: "Képet vagy PDF-et tölts fel.",
    no_key:
      "Nincs beállítva GEMINI_API_KEY. Add hozzá a .env.local fájlhoz, vagy próbáld ki a mintablokkot.",
    read_failed: "Nem sikerült beolvasni a blokkot.",
    quota: "A napi AI-keret elfogyott, ezt a blokkot ma nem lehet beolvasni. Próbáld újra holnap, vagy használd a mintablokkot.",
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
    autoStarredSoon: "Automatikusan csillagozva: hamarosan lejár a garanciája",
    details: "Részletek",
    hideDetails: "Részletek elrejtése",
    hide: "Elrejtés",
    viewReceipt: "A mentett blokk megnyitása →",
    delete: "🗑️ Tétel törlése",
    deleteAsk: "Törlöd ezt a tételt a blokkjáról?",
    deleteYes: "Törlés",
    deleteNo: "Mégse",
    open: (name) => `${name} megnyitása`,
    back: (name) => `← ${name}`,
    unsaved: "Vannak mentetlen módosítások.",
    save: "Módosítások mentése",
    discard: "Elvetés",
    saved: "Mentve.",
    gone: "Ez a tétel már nincs a blokkjaid között.",
    photoNow: "A fotók azonnal mentődnek.",
  },
  twin: {
    title: "Digitális iker",
    kindLabel: (name: string) => `${name}: típus`,
    kind: { consumable: "🛒 Fogyóeszköz (elhasználódik)", durable: "💎 Értéktárgy (digitális iker)", collectible: "💎 Értéktárgy (gyűjtemény)" },
    whyUser: "Te állítottad be",
    whyVintage: (y: number) => `Gyűjtemény: ${y}-es évjárat`,
    whyAge: (n: number) => `Gyűjtemény: ${n} éves érlelés`,
    whyPrice: (amount: string) => `Gyűjtemény: palackonként ${amount} felett`,
    whyCategory: "Gyűjtemény: a Gyűjtemény kategóriában",
    whyIm: (n: number, name: string) => `Megtartott tárgy: az IM-listán ${n}. ${name}`,
    whyNotIm: "Megtartott tárgy: nincs az IM-listán (csak kellékszavatosság)",
    whyEstimated: "Megtartott tárgy (a garancia a kategóriából becsült)",
    whyConsumable: "Elhasználódik: nincs iker, Árfigyelő-árakkal összevetve",
    whyNotProduct: "Nem termék: nincs iker",
    price: "Ár",
    store: "Bolt",
    bought: "Vásárlás",
    delivered: "Kézbesítés",
    addDelivery: "Online vetted? Add meg a kézbesítés napját",
    deliveryLabel: "Kézbesítés napja",
    edit: "módosítás",
    clear: "Törlés",
    receipt: "Blokk",
    receiptAlt: "Mentett blokk",
    photo: "Termékfotó",
    photoAdd: "📷 Fotó hozzáadása",
    photoReplace: "Csere",
    photoRemove: "Törlés",
    photoAlt: (name: string) => `${name} fotója`,
    photoWhy: "A tárgyról és a sorozatszámáról készült fotó segít a biztosítási és garanciális ügyekben.",
    photoFailed: "A fotót nem sikerült menteni.",
    photoNoServer: "Előbb mentsd a blokkot, utána adhatsz hozzá fotót.",
    warrantyUntil: (d: string) => `Kötelező jótállás vége: ${d}`,
    legalUntil: (d: string) => `Kellékszavatosság vége: ${d}`,
    extendedUntil: (d: string) => `Kiterjesztett jótállás vége: ${d}`,
    imOn: (n: number, name: string) => `Az IM-listán: ${n}. ${name}`,
    imNot: "Nincs az IM-listán",
    imEstimated: "a kategóriából becsülve",
    fromDelivery: (d: string) => `a kézbesítéstől, ${d}`,
    fromPurchase: "a vásárlástól",
    usedNote: "Használt termék: az eladó 1 évre rövidítheti a szavatosságot; nézd meg a blokkot vagy a szerződést. Kötelező jótállás nincs.",
    usedLabel: "Használt termék",
    usedOn: "☑ Használt termék",
    usedOff: "☐ Használt termék",
    proofTitle: "Tulajdon és érték igazolása",
    proofText: "Őrizd meg a blokkot és egy fotót a palackról: igazolják, hogy a tiéd, és mennyit fizettél érte, biztosításhoz vagy lopás bejelentéséhez.",
    proofVintage: (y: number) => `${y}-es évjárat`,
    proofAge: (n: number) => `${n} éves`,
    proofPaid: (amount: string) => `Fizetve: ${amount}`,
    claim: "🛠️ Valami baj van vele?",
    stolen: "🛠️ Ellopták vagy megsérült?",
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
  calendar: {
    add: "📅 Naptárba",
    addTitle:
      "Naptári esemény letöltése a garancia lejárati napjára, emlékeztetővel egy hónappal és egy héttel előtte",
    google: "Google Naptár",
    googleTitle: "Megnyitás a Google Naptárban (emlékeztető nélkül)",
    addAll: (n) => `📅 ${n} tétel a naptárba`,
    pick: "📅 Naptárba…",
    pickTitle: "Válaszd ki, mely garanciák kerüljenek a naptárba",
    cancel: "Mégse",
    selectAll: "Összes kijelölése",
    selectStarred: "Csak a csillagozottak",
    selectNone: "Kijelölés törlése",
    selected: (n) => `${n} kijelölve`,
    addAllTitle:
      "Egy naptárfájl a kijelölt garanciákkal, mindegyik emlékeztetővel egy hónappal és egy héttel előtte",
    event: (name) => `Lejár a garancia: ${name}`,
    reminder: (name) => `Hamarosan lejár a garancia: ${name}`,
    // The Hungarian date already ends with a dot ("2023. dec. 20.").
    bought: (store, date) => `Vásárlás: ${store}, ${date}`,
    type: (label) => `Garancia: ${label}.`,
    keep: "Őrizd meg a blokkot, a reklamációhoz kell. Ezen nap előtt nézd át a terméket, és a hibát jelezd a boltnak.",
    file: "garancia",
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
    autoSoon: "Azok a tételek is kapjanak csillagot, amelyek garanciája egy hónapon belül lejár",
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
      `${n} blokk mentve. A törlés a feltöltött fájlokat és a termékfotókat is eltávolítja.`,
    deleteAll: "Minden blokk törlése",
    collectTitle: "🍷 Gyűjtemény",
    collectText:
      "Egy bor vagy szeszes ital gyűjteményi tárgy lesz (digitális iker értékigazolással), ha legalább 10 éves érlelésű, legalább 5 éves évjáratú, vagy palackonként ettől az ártól. A módosítás azonnal átsorolja a mentett tételeket.",
    collectFrom: "Egy palack gyűjteményi tárgy ettől az ártól:",
  },
  savings: {
    title: "Megtakarítás-ellenőrzés",
    headline: (chain, amount) => `Ha ${chain} üzletben vásárolt volna, ennyit spórolt volna: ${amount}`,
    basis: (pct, paid, cost, lines, of) =>
      `Az Ön ${of} árazható termékéből az ott listázott ${lines} alapján: kb. ${cost} ott ${paid} helyett (${pct}%-kal kevesebb).`,
    yearlyOwn: (amount, n) =>
      `Ezzel az ütemmel évente kb. ${amount}, az Ön ${n} ellenőrzött blokkja alapján.`,
    yearlyWeekly: (amount) =>
      `Évente kb. ${amount}, ha Ön hetente így vásárol.`,
    thin: (chain) =>
      `Az Árfigyelő kevés terméket listáz innen: ${chain}, ezért az összehasonlításból hiányozhat egy olcsóbb kosár.`,
    stale: (data, receipt) =>
      `Az árakat a következő napi adatokkal vetettük össze: ${data}. Az Ön blokkjának dátuma: ${receipt}.`,
    source: (date) => `Árak: Árfigyelő, GVH${date ? `, ${date}-i adatok` : ""}. „Tól” árakként jelennek meg.`,
    empty: {
      nothing: "Egyetlen másik kereskedő sem listázza az Árfigyelőben a blokk termékeit, ezért nincs mit összehasonlítani.",
      unsureOnly: "Erősítse meg az egyezéseket a megtakarítás megtekintéséhez.",
      allCheapest: "Jó vásárlás: ma egyetlen másik kereskedőnél sem lett volna olcsóbb ez a kosár.",
      noMatches: "Ezen a blokkon nem kerestünk élelmiszertételt, így nincs mit összehasonlítani.",
      foreignCurrency: "Az Árfigyelő árai csak forintban vannak, ezért ez a blokk nem ellenőrizhető.",
      noData: "Az Árfigyelő árai nincsenek betöltve ezen a szerveren, így a megtakarítás-ellenőrzés elmaradt.",
      failed: "A megtakarítás-ellenőrzés nem sikerült. A blokk így is hozzáadható.",
    },
    saveTitle: (chain) => `Tételek, amelyeken spórolhat itt: ${chain}`,
    saveRow: (amount) => `megtakarítás: ${amount}`,
    saveDearer: (n) => `${n} további tétel ott drágább vagy ugyanannyi; a fenti összeg ezt már tartalmazza.`,
    arrowTitle: (paid, cost, chain) => `Kifizetve: ${paid}; itt: ${chain}, ${cost}-tól`,
    similarMark: "≈ hasonló termék, nem pontosan ugyanaz",
    lineCheaper: (cost, chain) => `→ ${cost}, ${chain}`,
    howTitle: "Hogyan árazták",
    howSame: (name) => `Ugyanaz a termék: ${name}`,
    howEquivalent: (name) => `Egyenértékű termék: ${name}`,
    howWeb: (name) => `Webes ár, nem Árfigyelő: ${name}`,
    howCost: (paid, cost) => `kifizetve: ${paid}, ott kb. ${cost}`,
    webNote: "A webes árak tájékoztató polcárak kereskedők weboldalairól, nem Árfigyelő-adatok.",
    webDate: (date) => `ellenőrizve: ${date}`,
    checking: "Árak összehasonlítása…",
    yearlyLabel: "Évente",
    yearlyNone: "Még kevés az ellenőrzött blokk",
    yearlyHint: (n) => `Az elmúlt 12 hónap ${n} ellenőrzött blokkjából, vagy egy blokk 52-szerese.`,
  },
  claim: {
    button: "Valami gond van vele? Segítség",
    navHelp: "Elromlott valami? Segítség",
    bannerTitle: "Elromlott valami, vagy visszavinnél valamit?",
    bannerText: "Egy perc alatt kiderül, mi jár neked, és kapsz egy elküldhető levelet.",
    bannerCta: "Segítség →",
    helpTitle: "Segítség egy vásárláshoz",
    helpIntro:
      "Válaszd ki a terméket, és válaszolj néhány gyors kérdésre. Megmutatjuk, mi jár neked a magyar fogyasztóvédelmi szabályok szerint, mi a következő lépés, és kapsz egy elküldhető levelet.",
    helpCases: [
      "🔧 Hibás vagy elromlott",
      "💥 Balesetben megsérült",
      "🕵️ Ellopták",
      "↩️ Vissza szeretnéd vinni",
    ],
    pickTitle: "Melyik termékről van szó?",
    showAll: "Minden termék mutatása",
    pickSearch: "Keresés a termékeid között…",
    pickEmpty: "Még nincs garanciális terméked. Olvass be egy blokkot, és itt megjelennek.",
    pickNoMatch: "Nincs találat.",
    pickUntil: (d) => `garancia eddig: ${d}`,
    pickExpired: (d) => `garancia lejárt: ${d}`,
    pickAnother: "Másik termék választása",
    letterLang: "A levél nyelve:",
    letterLangHint: "A magyar üzletek a magyar levélre gyorsabban reagálhatnak.",
    title: "Panaszsegéd",
    intro:
      "Válaszolj néhány gyors kérdésre. Megmutatjuk, mi jár neked a magyar fogyasztóvédelmi szabályok szerint, mi a következő lépés, és kapsz egy elküldhető levelet.",
    loading: "Blokkok betöltése…",
    notFound: "Ez a tétel nem található. Lehet, hogy törölted.",
    daysSince: (n) => (n <= 0 ? "ma vásárolva" : `${n} napja vásárolva`),
    qCause: "Mi írja le legjobban a problémát?",
    cause: {
      fault: "Hibás / elromlott",
      accident: "Baleset (leejtettem, folyadék…)",
      theft: "Ellopták",
      changed_mind: "Nincs baja, vissza szeretném vinni",
    },
    qWhat: "Mi történt?",
    qWhatHint: "Egy-két mondat elég. Bekerül a levélbe.",
    qWhatPlaceholder: "pl. Bekapcsoláskor fekete marad a képernyő.",
    qChannel: "Hol vásároltad?",
    channel: { store: "Üzletben", online: "Online" },
    qWish: "Mit szeretnél?",
    wish: { repair: "Javítás", replace: "Csere", refund: "Pénz vissza", unsure: "Nem tudom" },
    qRepairs: "Javították már ezt a hibát korábban?",
    repairs: (n) => (n === 0 ? "Nem" : n >= 3 ? "3-szor vagy többször" : `${n}×`),
    qCard: "Megvan a jótállási jegy?",
    qCardHint:
      "50 000 Ft felett az üzletnek adnia kellett, papíron vagy elektronikusan. Ha nincs meg, az sem végzetes.",
    card: { have: "Igen", missing: "Nincs / elveszett", unsure: "Nem tudom" },
    qUnused: "Használatlan és a csomagolásában van?",
    yes: "Igen",
    no: "Nem",
    submit: "Segítséget kérek",
    route: {
      withdrawal: {
        title: "Indoklás nélkül visszaküldheted",
        text: "Online vásároltad és még a 14 napon belül vagy, így elállhatsz a vásárlástól. Indoklás nem kell.",
      },
      swap: {
        title: "Az üzletnek ki kell cserélnie",
        text: "Kötelező jótállás vonatkozik rá, és a vásárlástól számított 3 munkanapon belül vagy, ezért az üzletnek újat kell adnia, nem javíthatja.",
      },
      warranty: {
        title: "Kötelező jótállási igény",
        text: "Az üzletnek meg kell javítania vagy ki kell cserélnie. Ha elutasítja, neki kell bizonyítania, hogy a hibát te okoztad.",
      },
      legal: {
        title: "Kellékszavatossági igény",
        text: "Minden termékre 2 év kellékszavatosság jár. Az üzletnek meg kell javítania vagy ki kell cserélnie a hibás terméket.",
      },
      extended: {
        title: "Kiterjesztett jótállási igény",
        text: "A törvényes idő lejárt, de vannak extra garanciális éveid. Ezekre a saját feltételeik vonatkoznak.",
      },
      insurance: {
        title: "Ez biztosítási ügy",
        text: "A jótállás a hibákra vonatkozik, a balesetre és a lopásra nem. A lakás- vagy készülékbiztosításod fizethet, a mentett blokk igazolja a tulajdont és az értéket.",
      },
      store_policy: {
        title: "A visszavétel az üzleten múlik",
        text: "Üzletben vásárolt, hibátlan termék visszavételére nincs törvényes jog. Sok üzlet mégis visszaveszi, érdemes megkérdezni.",
      },
      expired: {
        title: "A garancia lejárt",
        text: "Jogi igény már nem érvényesíthető, de egy méltányossági kérés vagy a gyártó még segíthet.",
      },
    },
    sellerProves: "Az üzletnek kell bizonyítania, hogy a hibát te okoztad, nem fordítva.",
    stronger: "Rögtön kérheted a cserét vagy a pénzed visszafizetését.",
    checkTitle: "Biztosan ez a helyes válasz?",
    again: "Válaszok módosítása",
    deadlinesTitle: "Határidők",
    deadline: {
      withdrawal: "Visszaküldés indoklás nélkül (online, 14 nap)",
      swap: "Az üzlet csak cserélhet, nem javíthat (3 munkanap)",
      presumption: "Az üzletnek kell bizonyítania, hogy a hiba nem volt meg vásárláskor",
      statutory: "A törvényes jótállás vége (utána az extra évek jönnek)",
      guarantee: "Minden garancia vége",
    },
    inDays: (n) => (n <= 0 ? "ma" : n === 1 ? "holnap" : `${n} nap múlva`),
    stepsTitle: "Következő lépések",
    steps: {
      withdrawal_notify:
        "Írásban jelezd a webáruháznak, hogy elállsz (az alábbi levél jó erre), még a 14 nap letelte előtt.",
      withdrawal_send_back:
        "A jelzéstől számított 14 napon belül küldd vissza a terméket. A visszaküldés postaköltségét neked kellhet állnod.",
      withdrawal_refund:
        "A jelzésedtől számított 14 napon belül vissza kell fizetniük a vételárat az alap szállítási díjjal együtt. Megvárhatják, amíg a termék visszaér.",
      withdrawal_used:
        "Ha a kipróbáláshoz szükségesnél jobban használtad, az értékcsökkenést levonhatják.",
      store_ask_policy:
        "Kérdezd meg az üzlet visszavételi szabályait. Sok lánc 14–30 napon belül visszaveszi a termékeket, de ez az ő döntésük, nem a jogod.",
      store_bring_unused: "Vidd vissza használatlanul, eredeti csomagolásában, a blokkal együtt.",
      swap_go_now: "Még a határidő előtt menj vissza az üzletbe, és kérd a cserét.",
      swap_refuse_repair:
        "Ha javítást ajánlanak, mondhatsz nemet: 3 munkanapon belül ki kell cserélniük.",
      claim_go:
        "Vidd vissza az üzletbe, ahol vetted (vagy a jótállási jegyen szereplő szervizbe).",
      claim_record: "Kérj jegyzőkönyvet a panaszodról, és őrizd meg a másolatot.",
      claim_repair_first:
        "Az üzlet általában először javít vagy cserél. Árleszállítás vagy visszafizetés csak akkor jár, ha ez nem sikerül.",
      claim_30_days: "Ha a javítás 30 napon belül nem történik meg, kérheted a cserét.",
      claim_reasonable:
        "A javításnak észszerű időn belül meg kell történnie. Ha nem, árleszállítást vagy a pénzed visszafizetését kérheted.",
      claim_repairs_refund:
        "Már 3-szor javították, ezért kérheted a cserét vagy a pénzed visszafizetését.",
      legal_show_fault:
        "Már több mint egy év eltelt, ezért neked kell igazolnod, hogy a hiba vásárláskor is megvolt, például egy szerviz írásos véleményével.",
      extended_terms:
        "A törvényes idő lejárt, most a kiterjesztett jótállás érvényes. A saját szerződése mondja meg, hol kell jelezni és mire vonatkozik.",
      theft_police: "Tegyél feljelentést a rendőrségen, és jegyezd fel az ügyszámot.",
      insurance_check:
        "Nézd meg, fedezi-e a lakás- vagy készülékbiztosításod (a kötvényben áll, vagy kérdezd a biztosítót).",
      insurance_claim:
        "Jelentsd be a biztosítónak. A blokk igazolja, hogy a tiéd volt és mennyibe került.",
      insurance_not_guarantee:
        "A jótállás és a kellékszavatosság nem vonatkozik balesetre vagy lopásra, így az üzletnek itt nincs kötelezettsége.",
      expired_ask_goodwill:
        "Kérj méltányosságból javítást vagy kedvezményt az üzlettől. Nem jár, de gyakran működik.",
      expired_manufacturer:
        "Nézd meg a gyártó honlapját: egyesek a törvényesnél hosszabb garanciát adnak.",
      expired_repair_shop: "Kérj árajánlatot egy független szerviztől.",
    },
    docsTitle: "Vidd magaddal",
    docs: {
      receipt: "A blokkot (itt el van mentve, így a kifakult papír sem gond)",
      item: "Magát a terméket",
      photos: "Fényképeket a hibáról",
      order: "A rendelés visszaigazolását és a rendelésszámot",
      packaging: "Az eredeti csomagolást",
      value: "Az érték igazolását (a blokk ezt igazolja)",
      card: "A jótállási jegyet",
      card_missing: "Nincs jótállási jegy? A blokk akkor is igazolja a vásárlást. A levél ezt meg is említi.",
    },
    openReceipt: "A mentett blokk megnyitása",
    letterTitle: "A leveled",
    letterHint:
      "Töltsd ki a [szögletes zárójeles] részeket, majd küldd el e-mailben, nyomtasd ki, vagy mutasd meg a pultnál. Itt szerkesztheted is.",
    copy: "Másolás",
    copied: "Kimásolva ✓",
    download: "Letöltés",
    writing: "A Gemini csiszolja a levelet…",
    byGemini: (m) =>
      `A megfogalmazást a ${m} csiszolta. Az útvonal, a jogok és a határidők az alkalmazás szabályaiból jönnek, nem az AI-tól.`,
    byTemplate:
      "Sablonlevél (nincs GEMINI_API_KEY, vagy a Gemini nem volt elérhető). Az alkalmazás szabályai töltötték ki, a leírásod pedig úgy került bele, ahogy beírtad, ezért a levél nyelvén írd.",
    disclaimer:
      "Általános tájékoztatás a magyar fogyasztóvédelmi szabályokról, nem jogi tanácsadás. Az ünnepnapok egy-két nappal kitolhatják a határidőket.",
  },
  recalls: {
    title: "Termékvisszahívások",
    intro:
      "A termékeidet összevetjük az EU Safety Gate veszélyes termékekről szóló riasztásaival márka, típusszám és vonalkód alapján. Nincs benne AI, a listát naponta egyszer töltjük le.",
    cardTitle: (n: number) => `${n} termékedet visszahívták`,
    cardText: "Ne használd tovább, és nézd meg a hivatalos bejelentést.",
    details: "Részletek →",
    none: (n: number) => `A ${n} termékedből egyiket sem hívták vissza.`,
    empty: "Előbb adj hozzá egy blokkot: a termékeidet itt ellenőrizzük.",
    checking: "Ellenőrzés…",
    checkNow: "Ellenőrzés most",
    failed: "Az ellenőrzés nem sikerült. Próbáld újra később.",
    source: "Forrás: EU Safety Gate",
    status: (alerts: number, weeks: number, when: string) =>
      weeks
        ? `${alerts} riasztás az utolsó ${weeks} heti jelentésből, letöltve: ${when}.`
        : "Az élő listát még nem sikerült letölteni, csak a beépített riasztásokat nézzük.",
    bought: (store: string, date: string) => `Vásárolva: ${store}, ${date}`,
    alertFor: "Riasztás",
    model: "Típus",
    barcode: "Vonalkód",
    batch: "Gyártási tétel",
    risk: "Kockázat",
    danger: "Mi a baj vele",
    measures: "Intézkedés",
    official: "Hivatalos bejelentés ↗",
    reason: {
      barcode: "Azonos vonalkód",
      model: "Azonos márka és típusszám",
      name: "Azonos márka és terméknév",
    },
    unsure: "Szöveg alapján egyezik: nézd meg a típust és a gyártási tételt a termékeden.",
    dismiss: "Nem az enyém, elrejtés",
    hidden: (n: number) => `${n} elrejtve`,
    showHidden: "Mutasd újra",
  },
  priceDrops: {
    cardTitle: (n: number) => `${n} megvett termékednek csökkent az ára`,
    cardText: "Az elmúlt 30 napban vetted, és most olcsóbban árulják. Lehet, hogy visszakaphatod a különbözetet.",
    paidNow: (paid: string, now: string, chain: string) => `Fizettél: ${paid}, most: ${now} (${chain})`,
    saving: (amount: string, pct: number) => `−${amount} (−${pct}%)`,
    elsewhere: (chain: string, price: string) => `Még olcsóbb itt: ${chain}, ${price}`,
    returnOnline: (days: number) =>
      `Online rendelés: még ${days} napig indoklás nélkül elállhatsz a vásárlástól, aztán megveheted újra olcsóbban.`,
    askStore: (chain: string) =>
      `Kérd a különbözet visszatérítését itt: ${chain}. Vidd a blokkot, és mutasd meg a mostani árat. Sok bolt ad árgaranciát.`,
    demo: "Demó ár (minta blokk)",
    source: (date: string) => `Ugyanaz a termék, ugyanabban a láncban. Árak: Árfigyelő, ${date}.`,
    dismiss: "Elrejtés",
    openReceipt: "Blokk →",
    followed: "⭐ figyelt",
    notifyTitle: (name: string, saving: string) => `📉 Olcsóbb lett: ${name} ${saving}`,
    notifyAsk: "🔔 Értesítést kérek",
    watch: "👁 Ár figyelése",
    watching: "👁 Árát figyeljük ✓",
    watchStarred: "⭐ Csillagozott: az árát figyeljük",
    settingsTitle: "Árcsökkenés értesítés",
    settingsText:
      "A csillagozott tételeket és azokat, amelyeknél bekapcsoltad az „Ár figyelése” gombot, összevetjük a mai árakkal (Árfigyelő), 30 nap után is. Ha valamelyik olcsóbb lesz, mint amennyit fizettél, értesítést kapsz.",
    notifyLabel: "Értesítés, ha egy figyelt tétel olcsóbb lett",
    notifyBlocked: "Az értesítések tiltva vannak ennél az oldalnál. Engedélyezd a böngésző webhely-beállításaiban.",
    notifyUnsupported: "Ez a böngésző nem tud értesítést mutatni.",
    notifyLimit:
      "Az értesítés akkor jön, ha az AfterBuy nyitva van egy fülön, vagy alkalmazásként telepítetted. Teljesen bezárt alkalmazáshoz szerver kellene, ami a demóban még nincs.",
    notifyTest: "Próba értesítés",
    testTitle: "📉 Az AfterBuy árértesítései bekapcsolva",
    testBody: "Ilyen üzenetet kapsz, ha egy figyelt tétel olcsóbb lesz.",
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
  pets: { name: "Háziállat", tagline: "Állateledel és alom.", examples: ["Kutyatáp", "Macskaalom", "Jutalomfalat", "Madáreleség"] },
  other: { name: "Egyéb", tagline: "Minden más, ami elhasználódik.", examples: ["Ajándékkártya", "Betétdíj", "Üzemanyag"] },
  tech: { name: "Elektronika és háztartási gépek", tagline: "Telefonok, laptopok, tévék és háztartási gépek.", examples: ["Telefon", "Laptop", "Tévé", "Mosógép"] },
  home: { name: "Otthon, barkács és autó", tagline: "Bútorok, szerszámok, kert és autós alkatrészek.", examples: ["Kanapé", "Lámpa", "Fúrógép", "Gumiabroncs"] },
  sports: { name: "Sport és szabadidő", tagline: "Kerékpárok, edzőeszközök és kemping.", examples: ["E-bike", "Futóóra", "Sátor", "Súlyzók"] },
  fashion: { name: "Divat", tagline: "Cipők, ruhák, táskák és kiegészítők.", examples: ["Sportcipő", "Kabát", "Táska", "Óra"] },
  entertainment: { name: "Játék, könyv és média", tagline: "Játékok, babafelszerelés, konzolok, könyvek és zene.", examples: ["LEGO", "Konzol", "Könyvek", "Babakocsi"] },
  collectibles: { name: "Gyűjtemény", tagline: "Évjáratos bor, érlelt whisky és más értéktárgyak.", examples: ["Évjáratos bor", "18 éves whisky", "Konyak", "Műalkotás"] },
  "valuables-other": { name: "Egyéb értéktárgyak", tagline: "Szemüveg, állatfelszerelés és minden más, amit megtartasz.", examples: ["Szemüveg", "Lázmérő", "Kutyaágy", "Póráz"] },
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

