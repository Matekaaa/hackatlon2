// Sample receipts for trying the app without a photo or an API key. Each is
// a stored answer (as Gemini would read its image), added straight to the
// review step without calling Gemini, and always labelled as a sample/mock.
// Between them they show every guarantee stage and both item groups.

import { addDays } from "./claim.ts";
import { finishReceipt, sampleReceipt, type RawLine, type RawReceipt } from "./receipt.ts";

// The online order sample moves with the calendar, so its 14-day return
// countdown (F11) is always running in a demo. Local date, as todayIso.
const localToday = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const daysAgo = (n: number) => addDays(localToday(), -n);

export type Sample = {
  id: string;
  image: string; // under public/
  raw: RawReceipt & { deliveredOn?: string | null };
  note: { en: string; hu: string };
};

const line = (
  rawName: string,
  productName: string,
  productNameHu: string,
  price: number,
  category: string,
  extra: Partial<RawLine> & { deliveredOn?: string | null } = {},
): RawLine => ({
  rawName,
  productName,
  productNameHu,
  quantity: 1,
  unitPrice: price,
  lineTotal: price,
  category,
  ...extra,
});

const withTotal = <R extends Omit<RawReceipt, "total">>(r: R): R & { total: number } => ({
  ...r,
  total: r.lines.reduce((s, l) => s + l.lineTotal, 0),
});

export const samples: Sample[] = [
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
    id: "mediamarkt",
    image: "/samples/mediamarkt.png",
    raw: withTotal({
      store: "MediaMarkt Budapest Árkád",
      date: "2026-11-28",
      currency: "HUF",
      lines: [
        line("BOSCH SMS4HVI33E MOSOGATOGEP", "Bosch Serie 4 dishwasher", "Bosch Serie 4 mosogatógép", 259990, "tech", { kind: "durable", imItem: 1 }),
        line("PHILIPS EP2231 KAVEGEP", "Philips EP2231 coffee machine", "Philips EP2231 kávégép", 129990, "tech", { kind: "durable", imItem: 2 }),
        line("GARANCIA +1 EV", "Extended warranty +1 year", "Kiterjesztett garancia +1 év", 14990, "other", { warrantyYears: 1, kind: "consumable", imItem: 0 }),
        line("HDMI KABEL 2M", "HDMI cable 2 m", "HDMI kábel 2 m", 3990, "tech", { kind: "durable", imItem: 38 }),
        line("DURACELL AA 4DB", "Duracell AA batteries, 4 pack", "Duracell AA elem, 4 db", 2490, "other", { kind: "consumable", imItem: 0 }),
      ],
    }),
    note: {
      en: "Last week: a dishwasher (3-year warranty), a coffee machine with a paid extra year",
      hu: "Múlt heti: mosogatógép (3 év jótállás), kávégép fizetős extra évvel",
    },
  },
  {
    id: "dm",
    image: "/samples/dm.png",
    raw: withTotal({
      store: "dm Westend",
      date: "2026-12-02",
      currency: "HUF",
      lines: [
        line("BALEA SAMPON 300ML", "Balea shampoo 300 ml", "Balea sampon 300 ml", 899, "drugstore", { kind: "consumable", imItem: 0 }),
        line("ELMEX FOGKREM 75ML", "Elmex toothpaste 75 ml", "Elmex fogkrém 75 ml", 1299, "drugstore", { kind: "consumable", imItem: 0 }),
        line("DAS GESUNDE PLUS C-VITAMIN", "Das gesunde Plus vitamin C", "Das gesunde Plus C-vitamin", 1149, "drugstore", { kind: "consumable", imItem: 0 }),
        line("DENKMIT MOSOGATOSZER", "Denkmit washing-up liquid", "Denkmit mosogatószer", 549, "drugstore", { kind: "consumable", imItem: 0 }),
        line("ALVERDE ARCKREM 50ML", "Alverde face cream 50 ml", "Alverde arckrém 50 ml", 1799, "drugstore", { kind: "consumable", imItem: 0 }),
        line("DMBIO ZABPEHELY 500G", "dmBio oat flakes 500 g", "dmBio zabpehely 500 g", 699, "groceries", { kind: "consumable", imItem: 0 }),
      ],
    }),
    note: {
      en: "This week: drugstore shopping only, no guarantees",
      hu: "E heti: csak drogériai termékek, garancia nélkül",
    },
  },
  {
    id: "decathlon",
    image: "/samples/decathlon.png",
    raw: withTotal({
      store: "Decathlon Budaörs",
      date: "2025-05-10",
      currency: "HUF",
      lines: [
        line("ROCKRIDER E-ST 100 E-BIKE", "Rockrider E-ST 100 e-bike", "Rockrider E-ST 100 elektromos kerékpár", 349990, "sports", { kind: "durable", imItem: 6 }),
        line("QUECHUA 2 FOS SATOR", "Quechua 2-person tent", "Quechua 2 személyes sátor", 39990, "sports", { kind: "durable", imItem: 23 }),
        line("KALENJI FUTOCIPO 44", "Kalenji running shoes, size 44", "Kalenji futócipő, 44-es méret", 24990, "fashion", { kind: "durable", imItem: 0 }),
        line("KERÉKPÁRZÁR U", "U-lock for bikes", "U-lakat kerékpárhoz", 7990, "sports", { kind: "durable", imItem: 38 }),
        line("FEHERJESZELET 3DB", "Protein bars, 3 pack", "Fehérjeszelet, 3 db", 1497, "groceries", { kind: "consumable", imItem: 0 }),
      ],
    }),
    note: {
      en: "1.5 years old: an e-bike and a tent, guarantees past half their time",
      hu: "Másfél éves: e-bike és sátor, a garanciák több mint fele eltelt",
    },
  },
  {
    id: "aruhaz",
    image: "/samples/aruhaz.png",
    raw: withTotal({
      store: "Belvárosi Áruház Budapest",
      date: "2026-11-20",
      currency: "HUF",
      lines: [
        line("OPTIKA SZEMUVEG KERET+LENCSE", "Prescription glasses, frame and lenses", "Szemüveg, keret és lencse", 89990, "drugstore", { kind: "durable", imItem: 33 }),
        line("MICROLIFE DIGIT. LAZMERO", "Microlife digital thermometer", "Microlife digitális lázmérő", 4990, "drugstore", { kind: "durable", imItem: 31 }),
        line("IBUPROFEN 400MG 20X", "Ibuprofen 400 mg, 20 tablets", "Ibuprofen 400 mg, 20 db tabletta", 1290, "drugstore", { kind: "consumable", imItem: 0 }),
        line("EGRI BIKAVER 0,75L", "Egri Bikavér red wine 0.75 l", "Egri Bikavér vörösbor 0,75 l", 2490, "groceries", { kind: "consumable", drink: true, imItem: 0 }),
        line("SINGLE MALT WHISKY 18 EVES 0,7L", "Single malt whisky, 18 years, 0.7 l", "Single malt whisky, 18 éves, 0,7 l", 24990, "groceries", { kind: "collectible", drink: true, ageYears: 18, imItem: 0 }),
        line("HASZNALT PHILIPS HAJSZARITO", "Philips hair dryer, used", "Philips hajszárító, használt", 12990, "tech", { kind: "durable", imItem: 20, used: true }),
      ],
    }),
    note: {
      en: "Last month: glasses and a thermometer (kept items in Drugstore), an 18-year whisky, an everyday wine, a used hair dryer",
      hu: "Múlt havi: szemüveg és lázmérő (megtartott tárgyak a drogériában), 18 éves whisky, hétköznapi bor, használt hajszárító",
    },
  },
  {
    id: "rossmann",
    image: "/samples/rossmann.png",
    raw: withTotal({
      store: "Rossmann Allee",
      date: "2026-11-29",
      currency: "HUF",
      lines: [
        line("NIVEA ANTI WRINKLE NAPPALI KREM 50ML", "Nivea Anti Wrinkle day cream pure & natural 50 ml", "Nivea Anti Wrinkle nappali arckrém pure & natural 50 ml", 2899, "drugstore", { kind: "consumable", imItem: 0 }),
        line("ISANA TUSFURDO 300ML", "Isana shower gel 300 ml", "Isana tusfürdő 300 ml", 499, "drugstore", { kind: "consumable", imItem: 0 }),
        line("COLGATE FOGKEFE MEDIUM", "Colgate toothbrush, medium", "Colgate fogkefe, közepes", 1290, "drugstore", { kind: "consumable", imItem: 0 }),
        line("ROSSMANN PAPIRZSEBKENDO 10X10", "Rossmann paper tissues 10 x 10", "Rossmann papírzsebkendő 10 x 10", 449, "drugstore", { kind: "consumable", imItem: 0 }),
        line("PHILIPS LED IZZO E27 8W", "Philips LED bulb E27 8 W", "Philips LED izzó E27 8 W", 1990, "home", { kind: "consumable", imItem: 0 }),
      ],
    }),
    note: {
      en: "Last week: a face cream that the EU has since recalled (recall alert demo)",
      hu: "Múlt heti: egy arckrém, amelyet azóta visszahívtak az EU-ban (visszahívás demó)",
    },
  },
  {
    // F11 demo: an online order delivered in three parcels, so the return
    // countdown shows all three colours (3, 6 and 10 days left).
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
        line("SZALLITASI DIJ", "Delivery fee", "Szállítási díj", 1499, "other", { kind: "consumable", imItem: 0 }),
      ],
    }),
    note: {
      en: "Online order of the last two weeks: three parcels, the 14-day return countdown is running",
      hu: "Az elmúlt két hét online rendelése: három csomag, fut a 14 napos visszaküldési visszaszámláló",
    },
  },
];

export const getSample = (id: string) => samples.find((s) => s.id === id);

// The reviewed form of a sample, as if it had just been read.
export const sampleResult = (s: Sample) => finishReceipt(s.raw, "mock");
