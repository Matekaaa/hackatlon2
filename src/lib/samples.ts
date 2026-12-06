// Sample receipts for trying the app without a photo or an API key. Each is
// a stored answer (as Gemini would read its image), added straight to the
// review step without calling Gemini, and always labelled as a sample/mock.
// Four of them: one big demo receipt with every feature first, then three
// that between them show every guarantee stage and both item groups.

import { addDays } from "./claim.ts";
import { finishReceipt, sampleReceipt, sumLines, type RawLine, type RawReceipt } from "./receipt.ts";
import type { WebPrice } from "./savings/types.ts";
import type { ExtraWarranty } from "./warranty.ts";

// The online order sample moves with the calendar, so its 14-day return
// countdown (F11) is always running in a demo. Local date, as todayIso.
const localToday = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const daysAgo = (n: number) => addDays(localToday(), -n);

// The big demo receipt: the one-tap main option in the sample picker and
// /scan?sample=demo. Not pre-loaded into the demo account (demoData.ts), so on
// stage it is new and adding it lights up the home page.
export const DEMO_SAMPLE_ID = "bemutato";

// The real paper receipt photographed live on stage (Tesco Rumbach, 6 Dec
// 2026). Its stored reading is also the backup for the live scan
// (src/lib/stageReceipt.ts). Like the demo receipt it is not pre-loaded into
// the demo account, or the live scan would show "already uploaded".
export const STAGE_SAMPLE_ID = "tesco-rumbach";

export type Sample = {
  id: string;
  image: string; // under public/
  raw: RawReceipt & { deliveredOn?: string | null };
  note: { en: string; hu: string };
  // Real offers for the very same product (same model code), looked up by hand
  // on Árukereső. They price lines the Árfigyelő table does not cover.
  offers?: Offer[];
};

// One shop's listed price for the exact product on a line, found on the date
// given. `url` is the Árukereső product page, which lists that shop's offer.
export type Offer = { rawName: string; name: string; shop: string; price: number; url: string; foundOn: string };

// The comparison site the offers come from: the "retailer" the savings card names.
export const OFFERS_CHAIN = "Árukereső";


const line = (
  rawName: string,
  productName: string,
  productNameHu: string,
  price: number,
  category: string,
  extra: Partial<RawLine> & { deliveredOn?: string | null; extraWarranty?: ExtraWarranty } = {},
): RawLine & { extraWarranty?: ExtraWarranty } => ({
  rawName,
  productName,
  productNameHu,
  quantity: 1,
  unitPrice: price,
  lineTotal: price,
  category,
  ...extra,
});

// The total paid, a paid warranty folded into its product included.
const withTotal = <R extends Omit<RawReceipt, "total">>(r: R): R & { total: number } => ({
  ...r,
  total: sumLines(r.lines),
});

export const samples: Sample[] = [
  {
    // The one big demo receipt: every feature on a single online order, so a
    // demo needs only this one. Dates move with the calendar, like "emag".
    // - Return countdown (F11): three parcels, 3, 6 and 10 days left.
    // - Price drops (src/lib/priceDrops/drops.ts): the headphones (still
    //   inside the 14 days) and the coffee machine (cheaper elsewhere too).
    // - Recall: the Nivea face cream (src/lib/recalls/snapshot.ts).
    // - Guarantees: 3 years (TV, laptop above 250 000 Ft), 2 years (coffee
    //   machine, headphones), +2 paid years on the TV, legal guarantee only
    //   (HDMI cable, shoes), 1 year for the used hair dryer.
    // - Collectibles: an 18-year whisky and a 2015 Tokaji Aszú.
    // - Consumables: groceries and drugstore lines, a delivery fee.
    // Expired guarantees need an old date, so they stay on the Tesco sample.
    id: "bemutato",
    image: "/samples/bemutato.png",
    raw: withTotal({
      store: "Belvárosi Áruház webshop",
      date: daysAgo(12),
      deliveredOn: daysAgo(11),
      currency: "HUF",
      lines: [
        // The "GARANCIA +2 EV" line printed under the TV (29 990 Ft) is folded
        // into the TV, so it is not an item of its own; it still counts in
        // the total.
        line("SAMSUNG QE65QN70HAU TV", "Samsung QE65QN70HAU 65\" Neo QLED TV", "Samsung QE65QN70HAU 65\" Neo QLED tévé", 329990, "tech", { kind: "durable", imItem: 15, extraWarranty: { years: 2, source: "receipt", price: 29990 } }),
        line("SONY WH-1000XM5 FEJHALLGATO", "Sony WH-1000XM5 headphones", "Sony WH-1000XM5 fejhallgató", 119990, "tech", { kind: "durable", imItem: 15, deliveredOn: daysAgo(8) }),
        line("LENOVO IDEAPAD 5 15", "Lenovo IdeaPad 5 15\" laptop", "Lenovo IdeaPad 5 15\" laptop", 279990, "tech", { kind: "durable", imItem: 16, deliveredOn: daysAgo(4) }),
        line("PHILIPS EP2231 KAVEGEP", "Philips EP2231 coffee machine", "Philips EP2231 kávégép", 129990, "tech", { kind: "durable", imItem: 2 }),
        line("HASZNALT PHILIPS HAJSZARITO", "Philips hair dryer, used", "Philips hajszárító, használt", 12990, "tech", { kind: "durable", imItem: 20, used: true }),
        line("HDMI KABEL 2M", "HDMI cable 2 m", "HDMI kábel 2 m", 3990, "tech", { kind: "durable", imItem: 38 }),
        line("SALOMON FUTOCIPO 44", "Salomon running shoes, size 44", "Salomon futócipő, 44-es méret", 24990, "fashion", { kind: "durable", imItem: 0 }),
        line("SINGLE MALT WHISKY 18 EVES 0,7L", "Single malt whisky, 18 years, 0.7 l", "Single malt whisky, 18 éves, 0,7 l", 24990, "groceries", { kind: "collectible", drink: true, ageYears: 18, imItem: 0 }),
        line("TOKAJI ASZU 5P 2015 0,5L", "Tokaji Aszú 5 puttonyos 2015, 0.5 l", "Tokaji Aszú 5 puttonyos 2015, 0,5 l", 34990, "collectibles", { kind: "consumable", drink: true, vintage: 2015, imItem: 0 }),
        line("NIVEA ANTI WRINKLE NAPPALI KREM 50ML", "Nivea Anti Wrinkle day cream pure & natural 50 ml", "Nivea Anti Wrinkle nappali arckrém pure & natural 50 ml", 2899, "drugstore", { kind: "consumable", imItem: 0 }),
        line("BALEA SAMPON 300ML", "Balea shampoo 300 ml", "Balea sampon 300 ml", 899, "drugstore", { kind: "consumable", imItem: 0 }),
        line("MIZO TEJFOL 20% 330G", "Mizo sour cream 20% 330 g", "Mizo tejföl 20% 330 g", 649, "groceries", { kind: "consumable", imItem: 0 }),
        line("BARNA KENYER 500G", "Brown bread 500 g", "Barna kenyér 500 g", 599, "groceries", { kind: "consumable", imItem: 0 }),
        line("DURACELL AA 4DB", "Duracell AA batteries, 4 pack", "Duracell AA elem, 4 db", 2490, "other", { kind: "consumable", imItem: 0 }),
        line("SZALLITASI DIJ", "Delivery fee", "Szállítási díj", 1499, "services", { kind: "consumable", imItem: 0 }),
      ],
    }),
    // Checked on Árukereső on 6 Dec 2026: the cheapest listed offer for the
    // same model. Lines with no cheaper exact offer have none (see the PR).
    offers: [
      {
        rawName: "SAMSUNG QE65QN70HAU TV",
        name: "Samsung QE65QN70HAU",
        shop: "euronics.hu",
        price: 239900,
        url: "https://www.arukereso.hu/televizio-c3164/samsung/qe65qn70hau-p1334404150/",
        foundOn: "2026-12-06",
      },
      {
        rawName: "SONY WH-1000XM5 FEJHALLGATO",
        name: "Sony WH-1000XM5 black (WH1000XM5B.CE7)",
        shop: "Alza.hu",
        price: 90490,
        url: "https://www.arukereso.hu/fulhallgato-fejhallgato-c3109/sony/wh-1000xm5-black-wh1000xm5b-ce7-p917190654/",
        foundOn: "2026-12-06",
      },
    ],
    note: {
      en: "The big demo receipt: everything on one order. Return countdown, 2 price drops, a recalled face cream, 1 to 5 year guarantees with a paid extra, a used item, collectibles and groceries",
      hu: "A nagy bemutató blokk: minden egy rendelésen. Visszaküldési visszaszámláló, 2 árcsökkenés, visszahívott arckrém, 1–5 éves garanciák fizetős extrával, használt termék, gyűjtői italok és élelmiszer",
    },
  },
  {
    // Read by hand from the photo (src/lib/stageReceipt.ts uses it as the
    // backup for the live scan). 435 + 599 + 599 + 689 + 50 = 2 372 Ft.
    id: STAGE_SAMPLE_ID,
    image: "/samples/stage.png",
    raw: {
      store: "Tesco Rumbach",
      date: "2026-12-06",
      currency: "HUF",
      total: 2372,
      lines: [
        line("PIZZA BACON 150G", "Pizza with bacon 150 g", "Bacon-ös pizza 150 g", 435, "groceries", { kind: "consumable", imItem: 0 }),
        line("TWIX XTRA 75G", "Twix Xtra chocolate bar 75 g", "Twix Xtra csokoládészelet 75 g", 599, "groceries", { kind: "consumable", imItem: 0 }),
        line("CHIO CHILI&LIME55G", "Chio chilli and lime crisps 55 g", "Chio chili-lime chips 55 g", 599, "groceries", { kind: "consumable", imItem: 0 }),
        line("FUZETEA OSZ-RÓ Z 1.5", "Fuze Tea zero peach and rose iced tea 1.5 l", "Fuze Tea Zero őszibarack-rózsa jegestea 1,5 l", 689, "groceries", { kind: "consumable", imItem: 0 }),
        line("PET VISSZAV. DÍJ", "PET bottle deposit", "PET visszaváltási díj", 50, "other", { kind: "consumable", imItem: 0 }),
      ],
    },
    note: {
      en: "The real Tesco receipt from the stage demo: snacks and a drink, paid by card",
      hu: "A színpadi bemutató valódi Tesco blokkja: rágcsa és egy üdítő, kártyával fizetve",
    },
  },
  {
    id: "tesco",
    image: "/sample-receipt.png",
    raw: sampleReceipt,
    note: {
      en: "3 years old: groceries, a laptop about to run out of warranty, a TV with 3 paid extra years, expired guarantees",
      hu: "3 éves: élelmiszer, lejáróban lévő laptopgarancia, tévé 3 év fizetős extra garanciával, lejárt garanciák",
    },
  },
  {
    // Everyday department store run: kept items with 1 to 3 years of
    // jótállás, legal guarantee only, a paid extra year, a used item, a
    // collectible and plain consumables, a recalled face cream (recall demo)
    // and two demo price drops (src/lib/priceDrops/drops.ts).
    id: "aruhaz",
    image: "/samples/aruhaz.png",
    raw: withTotal({
      store: "Belvárosi Áruház Budapest",
      date: "2026-11-28",
      currency: "HUF",
      lines: [
        line("BOSCH SMS4HVI33E MOSOGATOGEP", "Bosch Serie 4 dishwasher", "Bosch Serie 4 mosogatógép", 259990, "tech", { kind: "durable", imItem: 1 }),
        line("PHILIPS EP2231 KAVEGEP", "Philips EP2231 coffee machine", "Philips EP2231 kávégép", 129990, "tech", { kind: "durable", imItem: 2 }),
        line("GARANCIA +1 EV", "Extended warranty +1 year", "Kiterjesztett garancia +1 év", 14990, "other", { warrantyYears: 1, kind: "consumable", imItem: 0 }),
        line("OPTIKA SZEMUVEG KERET+LENCSE", "Prescription glasses, frame and lenses", "Szemüveg, keret és lencse", 89990, "drugstore", { kind: "durable", imItem: 33 }),
        line("SINGLE MALT WHISKY 18 EVES 0,7L", "Single malt whisky, 18 years, 0.7 l", "Single malt whisky, 18 éves, 0,7 l", 24990, "groceries", { kind: "collectible", drink: true, ageYears: 18, imItem: 0 }),
        line("MICROLIFE DIGIT. LAZMERO", "Microlife digital thermometer", "Microlife digitális lázmérő", 4990, "drugstore", { kind: "durable", imItem: 31 }),
        line("HASZNALT PHILIPS HAJSZARITO", "Philips hair dryer, used", "Philips hajszárító, használt", 12990, "tech", { kind: "durable", imItem: 20, used: true }),
        line("HDMI KABEL 2M", "HDMI cable 2 m", "HDMI kábel 2 m", 3990, "tech", { kind: "durable", imItem: 38 }),
        line("DURACELL AA 4DB", "Duracell AA batteries, 4 pack", "Duracell AA elem, 4 db", 2490, "other", { kind: "consumable", imItem: 0 }),
        line("EGRI BIKAVER 0,75L", "Egri Bikavér red wine 0.75 l", "Egri Bikavér vörösbor 0,75 l", 2490, "groceries", { kind: "consumable", drink: true, imItem: 0 }),
        line("NIVEA ANTI WRINKLE NAPPALI KREM 50ML", "Nivea Anti Wrinkle day cream pure & natural 50 ml", "Nivea Anti Wrinkle nappali arckrém pure & natural 50 ml", 2899, "drugstore", { kind: "consumable", imItem: 0 }),
        line("BALEA SAMPON 300ML", "Balea shampoo 300 ml", "Balea sampon 300 ml", 899, "drugstore", { kind: "consumable", imItem: 0 }),
        line("IBUPROFEN 400MG 20X", "Ibuprofen 400 mg, 20 tablets", "Ibuprofen 400 mg, 20 db tabletta", 1290, "drugstore", { kind: "consumable", imItem: 0 }),
      ],
    }),
    note: {
      en: "Last week: a dishwasher, a coffee machine with a paid extra year, glasses, a used hair dryer, an 18-year whisky and a face cream that has since been recalled",
      hu: "Múlt heti: mosogatógép, kávégép fizetős extra évvel, szemüveg, használt hajszárító, 18 éves whisky és egy azóta visszahívott arckrém",
    },
  },
  {
    // F11 demo: an online order delivered in three parcels, so the return
    // countdown shows all three colours (3, 6 and 10 days left). The
    // headphones got much cheaper since (demo price drop on the home page,
    // src/lib/priceDrops/drops.ts), still inside the withdrawal period.
    id: "emag",
    image: "/samples/emag.png",
    raw: withTotal({
      store: "eMAG online rendelés",
      date: daysAgo(12),
      deliveredOn: daysAgo(11),
      currency: "HUF",
      lines: [
        line("SONY WH-1000XM5 FEJHALLGATO", "Sony WH-1000XM5 headphones", "Sony WH-1000XM5 fejhallgató", 119990, "tech", { kind: "durable", imItem: 15 }),
        line("LOGITECH MX MASTER 3S EGER", "Logitech MX Master 3S mouse", "Logitech MX Master 3S egér", 34990, "tech", { kind: "durable", imItem: 16, deliveredOn: daysAgo(8) }),
        line("KINDLE PAPERWHITE 16GB", "Kindle Paperwhite 16 GB e-reader", "Kindle Paperwhite 16 GB e-könyv olvasó", 64990, "tech", { kind: "durable", imItem: 16, deliveredOn: daysAgo(4) }),
        line("ROCKRIDER E-ST 100 E-BIKE", "Rockrider E-ST 100 e-bike", "Rockrider E-ST 100 elektromos kerékpár", 349990, "sports", { kind: "durable", imItem: 6 }),
        line("HIGH PEAK 2 FOS SATOR", "High Peak 2-person tent", "High Peak 2 személyes sátor", 39990, "sports", { kind: "durable", imItem: 23 }),
        line("SALOMON FUTOCIPO 44", "Salomon running shoes, size 44", "Salomon futócipő, 44-es méret", 24990, "fashion", { kind: "durable", imItem: 0 }),
        line("SZALLITASI DIJ", "Delivery fee", "Szállítási díj", 1499, "services", { kind: "consumable", imItem: 0 }),
      ],
    }),
    note: {
      en: "Online order of the last two weeks: tech, an e-bike, a tent and running shoes in three parcels, the 14-day return countdown is running",
      hu: "Az elmúlt két hét online rendelése: műszaki cikkek, e-bike, sátor és futócipő három csomagban, fut a 14 napos visszaküldési visszaszámláló",
    },
  },
];

export const getSample = (id: string) => samples.find((s) => s.id === id);

// The reviewed form of a sample, as if it had just been read.
// Its offers come along as web prices, so the savings check uses them.
export function sampleResult(s: Sample) {
  const r = finishReceipt(s.raw, "mock");
  if (!s.offers?.length) return r;
  const webPrices: WebPrice[] = [];
  for (const o of s.offers) {
    const index = r.lines.findIndex((l) => l.rawName === o.rawName);
    if (index < 0) continue;
    webPrices.push({
      index,
      rawName: o.rawName,
      chain: OFFERS_CHAIN,
      name: `${o.name} · ${o.shop}`,
      price: o.price,
      url: o.url,
      fetchedAt: `${o.foundOn}T12:00:00.000Z`,
      exact: true,
    });
  }
  return { ...r, webPrices };
}
