// Sample receipts for trying the app without a photo or an API key. Each is
// a stored answer (as Gemini would read its image), added straight to the
// review step without calling Gemini, and always labelled as a sample/mock.
// Three of them, between them every guarantee stage and both item groups.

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
        line("SZALLITASI DIJ", "Delivery fee", "Szállítási díj", 1499, "other", { kind: "consumable", imItem: 0 }),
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
export const sampleResult = (s: Sample) => finishReceipt(s.raw, "mock");
