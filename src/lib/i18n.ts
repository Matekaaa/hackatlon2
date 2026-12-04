// Every piece of the app's own text, in English and Hungarian.
// English is the default; the choice lives in the browser (see store.ts).
// To add a text: add it to `en`, then TypeScript will ask for it in `hu`.

import type { Category, GroupId } from "./categories";
import type { GuaranteeType } from "./warranty";

export type Lang = "en" | "hu";
export const LANGS: Lang[] = ["en", "hu"];

const s = (n: number, one: string, many: string) => (n === 1 ? one : many);

const en = {
  nav: {
    home: "Home",
    scan: "Scan a receipt",
    library: "Search library",
    big: "Big purchases",
    starred: "Starred",
    warranties: "Warranties",
    settings: "Settings",
    login: "Log in",
    openMenu: "Open menu",
    closeMenu: "Close menu",
  },
  items: (n: number) => `${n} ${s(n, "item", "items")}`,
  overview: {
    heroTitle: "Photograph your receipt.",
    heroText:
      "See where your money goes by category, and keep every warranty, return and insurance claim ready.",
    scan: "Scan a receipt",
    sample: "Try the sample receipt",
    totalSpent: "Total spent",
    itemsFromReceipts: (n: number, r: number) =>
      `${n} ${s(n, "item", "items")} from ${r} ${s(r, "receipt", "receipts")}`,
    bigText: (n: number, from: string) =>
      `${n} ${s(n, "item", "items")} from ${from} upwards, across all categories, with receipts and guarantee dates kept.`,
    open: "Open →",
  },
  scan: {
    title: "Scan a receipt",
    intro:
      "Take a photo of a paper receipt or upload a PDF invoice. Gemini reads every line, and each item is sorted into a category.",
    choose: "Choose a photo or PDF",
    sample: "Use the sample receipt",
    sampleHint: "Groceries, tech, sneakers, LEGO, dog food and a 2015 Tokaji",
    reading: "Reading the receipt…",
    receiptAlt: "Receipt",
    sumOk: (n: number) => `✓ ${n} ${s(n, "line adds", "lines add")} up to the total`,
    sumOff: (sum: string) => `⚠ Lines add up to ${sum}, not the total`,
    live: (model: string) => `Read live by ${model}`,
    mock: "Mock: sample answer (no GEMINI_API_KEY set)",
    editTitle: "Something in the wrong category? Edit categories",
    editText:
      "An item moves to Consumables or Valuables with its category, and its guarantee date follows.",
    seeOverview: "See your spending overview →",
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
    noStarred: "No starred items yet. Tap ☆ next to any item.",
    noMatch: "No matching items.",
  },
  big: {
    title: "Big purchases",
    intro:
      "Your most expensive items from every category, with receipt and guarantee dates kept, ready for a warranty or insurance claim.",
    showing: (from: string) => `Showing every item from ${from} upwards.`,
    change: "Change in Settings",
    none: (from: string) => `No items from ${from} upwards yet.`,
    badge: "Big purchase",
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
    generic: "Guarantee",
    years: (n: number) => `${n} ${s(n, "yr", "yrs")}`,
    barExpired: "expired",
    daysLeft: (n: number) => `${n} ${s(n, "day", "days")} left`,
    monthsLeft: (n: number) => `${n} ${s(n, "month", "months")} left`,
    barLabel: "Guarantee time used",
    barTitle: (pct: number, left: string) => `${pct}% of the guarantee used, ${left}`,
    typesTitle: "Guarantee types in Hungary",
    here: (n: number) => `${n} here`,
    typesNote:
      "A paid warranty bought at the till is read from the receipt and counted automatically. Only a free extra from the store or the manufacturer is entered by hand, with “Got a free extra warranty?” on the item.",
    productNote:
      "Product guarantee (termékszavatosság) against the manufacturer also lasts 2 years, from when it put the product on the market.",
  },
  settings: {
    title: "Settings",
    bigTitle: "💎 Big purchases",
    bigText:
      "Any item from this amount upwards shows up in Big purchases, whatever its category.",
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
      `${n} ${s(n, "receipt", "receipts")} saved in this browser. Accounts and sync come later.`,
    deleteAll: "Delete all receipts",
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
    big: "Nagy vásárlások",
    starred: "Csillagozott",
    warranties: "Garanciák",
    settings: "Beállítások",
    login: "Bejelentkezés",
    openMenu: "Menü megnyitása",
    closeMenu: "Menü bezárása",
  },
  items: (n) => `${n} tétel`,
  overview: {
    heroTitle: "Fotózd le a blokkodat.",
    heroText:
      "Lásd kategóriánként, mire megy el a pénzed, és legyen kéznél minden garancia, csere és biztosítási igény.",
    scan: "Blokk beolvasása",
    sample: "Mintablokk kipróbálása",
    totalSpent: "Összes költés",
    itemsFromReceipts: (n, r) => `${n} tétel ${r} blokkról`,
    bigText: (n, from) =>
      `${n} tétel ${from} felett, minden kategóriából, megőrzött blokkal és szavatossági dátummal.`,
    open: "Megnyitás →",
  },
  scan: {
    title: "Blokk beolvasása",
    intro:
      "Fotózz le egy papírblokkot vagy tölts fel egy PDF számlát. A Gemini minden sort elolvas, és minden tételt kategóriába sorol.",
    choose: "Fotó vagy PDF kiválasztása",
    sample: "Mintablokk használata",
    sampleHint: "Élelmiszer, technika, sportcipő, LEGO, kutyatáp és egy 2015-ös tokaji",
    reading: "A blokk beolvasása…",
    receiptAlt: "Blokk",
    sumOk: (n) => `✓ A ${n} sor összege egyezik a végösszeggel`,
    sumOff: (sum) => `⚠ A sorok összege ${sum}, nem egyezik a végösszeggel`,
    live: (model) => `Élőben olvasta: ${model}`,
    mock: "Minta: előre megadott válasz (nincs GEMINI_API_KEY)",
    editTitle: "Rossz kategóriában van valami? Kategóriák szerkesztése",
    editText:
      "A tétel a kategóriájával együtt átkerül a Fogyasztási cikkek vagy az Értéktárgyak közé, és a garanciadátuma is követi.",
    seeOverview: "Költések áttekintése →",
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
    noStarred: "Még nincs csillagozott tétel. Koppints a ☆ jelre bármelyik tétel mellett.",
    noMatch: "Nincs találat.",
  },
  big: {
    title: "Nagy vásárlások",
    intro:
      "A legdrágább tételeid minden kategóriából, megőrzött blokkal és szavatossági dátummal, garanciális vagy biztosítási igényhez.",
    showing: (from) => `Minden tétel ${from} felett.`,
    change: "Módosítás a Beállításokban",
    none: (from) => `Még nincs ${from} feletti tétel.`,
    badge: "Nagy vásárlás",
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
    generic: "Garancia",
    years: (n) => `${n} év`,
    barExpired: "lejárt",
    daysLeft: (n) => `még ${n} nap`,
    monthsLeft: (n) => `még ${n} hónap`,
    barLabel: "Eltelt garanciaidő",
    barTitle: (pct, left) => `A garanciaidő ${pct}%-a eltelt, ${left}`,
    typesTitle: "Garanciatípusok Magyarországon",
    here: (n) => `${n} itt`,
    typesNote:
      "A kasszánál vásárolt fizetős jótállást a blokkról olvassuk be és automatikusan beszámítjuk. Csak a bolttól vagy gyártótól kapott ingyenes extrát kell kézzel megadni a tételnél, a „Kaptál ingyenes extra garanciát?” résznél.",
    productNote:
      "A gyártóval szembeni termékszavatosság szintén 2 évig tart, attól számítva, hogy a gyártó forgalomba hozta a terméket.",
  },
  settings: {
    title: "Beállítások",
    bigTitle: "💎 Nagy vásárlások",
    bigText:
      "Minden tétel ettől az összegtől felfelé megjelenik a Nagy vásárlások között, kategóriától függetlenül.",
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
      `${n} blokk mentve ebben a böngészőben. Fiókok és szinkronizálás később jönnek.`,
    deleteAll: "Minden blokk törlése",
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
  drugstore: { name: "Drogéria és szépségápolás", tagline: "Tisztálkodószerek, kozmetikumok és tisztítószerek.", examples: ["Sampon", "Fogkrém", "Mosószer", "Smink"] },
  health: { name: "Egészség és gyógyszertár", tagline: "Gyógyszerek, vitaminok és orvosi eszközök.", examples: ["Vitaminok", "Fájdalomcsillapító", "Lázmérő", "Szemüveg"] },
  tech: { name: "Technika és elektronika", tagline: "Telefonok, laptopok, tévék és kütyük.", examples: ["Telefon", "Laptop", "Tévé", "Fejhallgató"] },
  appliances: { name: "Háztartási gépek", tagline: "Nagy és kis konyhai és háztartási gépek.", examples: ["Mosógép", "Hűtő", "Porszívó", "Kávéfőző"] },
  home: { name: "Otthon és bútor", tagline: "Bútorok, dekoráció és háztartási cikkek.", examples: ["Kanapé", "Lámpa", "Edénykészlet", "Ágynemű"] },
  fashion: { name: "Cipő és divat", tagline: "Cipők, ruhák, táskák és kiegészítők.", examples: ["Sportcipő", "Kabát", "Táska", "Óra"] },
  sports: { name: "Sport és szabadidő", tagline: "Kerékpárok, edzőeszközök és kemping.", examples: ["E-bike", "Futóóra", "Sátor", "Súlyzók"] },
  kids: { name: "Gyerek és játék", tagline: "Játékok, babafelszerelés és iskolaszerek.", examples: ["LEGO", "Babakocsi", "Gyerekülés", "Társasjáték"] },
  entertainment: { name: "Játék, könyv és média", tagline: "Konzolok, videójátékok, könyvek és zene.", examples: ["Konzol", "Videójáték", "Könyvek", "Bakelit"] },
  "car-diy": { name: "Autó és barkács", tagline: "Szerszámok, kert és autós kiegészítők.", examples: ["Fúrógép", "Fűnyíró", "Gumiabroncs", "Menetrögzítő"] },
  pets: { name: "Háziállat", tagline: "Állateledel és kiegészítők.", examples: ["Kutyatáp", "Macskaalom", "Póráz", "Kutyafekhely"] },
  collectibles: { name: "Gyűjtemény", tagline: "Évjáratos bor, érlelt whisky és más értéktárgyak.", examples: ["Évjáratos bor", "18 éves whisky", "Konyak", "Műalkotás"] },
  other: { name: "Egyéb", tagline: "Minden más.", examples: ["Ajándékkártya", "Betétdíj", "Szolgáltatási díj"] },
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
