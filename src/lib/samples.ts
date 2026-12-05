// Sample receipts for trying the app without a photo or an API key. Each is
// a stored answer (as Gemini would read its image), added straight to the
// review step without calling Gemini, and always labelled as a sample/mock.
// Between them they show every guarantee stage and both item groups.

import { finishReceipt, sampleReceipt, type RawLine, type RawReceipt } from "./receipt";

export type Sample = {
  id: string;
  image: string; // under public/
  raw: RawReceipt;
  note: { en: string; hu: string };
};

const line = (
  rawName: string,
  productName: string,
  productNameHu: string,
  price: number,
  category: string,
  extra: Partial<RawLine> = {},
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

const withTotal = (r: Omit<RawReceipt, "total">): RawReceipt => ({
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
        line("BOSCH SMS4HVI33E MOSOGATOGEP", "Bosch Serie 4 dishwasher", "Bosch Serie 4 mosogatógép", 259990, "tech"),
        line("PHILIPS EP2231 KAVEGEP", "Philips EP2231 coffee machine", "Philips EP2231 kávégép", 129990, "tech"),
        line("GARANCIA +1 EV", "Extended warranty +1 year", "Kiterjesztett garancia +1 év", 14990, "other", { warrantyYears: 1 }),
        line("HDMI KABEL 2M", "HDMI cable 2 m", "HDMI kábel 2 m", 3990, "tech"),
        line("DURACELL AA 4DB", "Duracell AA batteries, 4 pack", "Duracell AA elem, 4 db", 2490, "other"),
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
        line("BALEA SAMPON 300ML", "Balea shampoo 300 ml", "Balea sampon 300 ml", 899, "drugstore"),
        line("ELMEX FOGKREM 75ML", "Elmex toothpaste 75 ml", "Elmex fogkrém 75 ml", 1299, "drugstore"),
        line("DAS GESUNDE PLUS C-VITAMIN", "Das gesunde Plus vitamin C", "Das gesunde Plus C-vitamin", 1149, "drugstore"),
        line("DENKMIT MOSOGATOSZER", "Denkmit washing-up liquid", "Denkmit mosogatószer", 549, "drugstore"),
        line("ALVERDE ARCKREM 50ML", "Alverde face cream 50 ml", "Alverde arckrém 50 ml", 1799, "drugstore"),
        line("DMBIO ZABPEHELY 500G", "dmBio oat flakes 500 g", "dmBio zabpehely 500 g", 699, "groceries"),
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
        line("ROCKRIDER E-ST 100 E-BIKE", "Rockrider E-ST 100 e-bike", "Rockrider E-ST 100 elektromos kerékpár", 349990, "sports"),
        line("QUECHUA 2 FOS SATOR", "Quechua 2-person tent", "Quechua 2 személyes sátor", 39990, "sports"),
        line("KALENJI FUTOCIPO 44", "Kalenji running shoes, size 44", "Kalenji futócipő, 44-es méret", 24990, "fashion"),
        line("KERÉKPÁRZÁR U", "U-lock for bikes", "U-lakat kerékpárhoz", 7990, "sports"),
        line("FEHERJESZELET 3DB", "Protein bars, 3 pack", "Fehérjeszelet, 3 db", 1497, "groceries"),
      ],
    }),
    note: {
      en: "1.5 years old: an e-bike and a tent, guarantees past half their time",
      hu: "Másfél éves: e-bike és sátor, a garanciák több mint fele eltelt",
    },
  },
];

export const getSample = (id: string) => samples.find((s) => s.id === id);

// The reviewed form of a sample, as if it had just been read.
export const sampleResult = (s: Sample) => finishReceipt(s.raw, "mock");
