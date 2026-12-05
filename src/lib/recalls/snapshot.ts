// A real alert copied from the Safety Gate weekly report 2026-48 (English and
// Hungarian XML, 4 Dec 2026). It is always included, so the "Rossmann" sample
// receipt shows a recall even offline or if the live download fails.

import type { RecallAlert } from "./types.ts";

export const snapshotAlerts: RecallAlert[] = [
  {
    id: "SR/03529/26",
    date: "2026-12-01",
    url: "https://ec.europa.eu/safety-gate-alerts/screen/webReport/alertDetail/10120008",
    brand: "Nivea",
    name: "ANTI WRINKLE DAY CREAM pure&natural",
    model: "",
    barcode: "4005808582310",
    batch: "40519976",
    image: "https://ec.europa.eu/safety-gate-alerts/public/api/notification/image/11245909",
    en: {
      category: "Cosmetics",
      product: "Face cream",
      risk: "Chemical",
      level: "Serious risk",
      danger:
        "According to the list of ingredients, the product contains 2-(4-tert-butylbenzyl) propionaldehyde (BMHCA), which is prohibited in cosmetic products. BMHCA may harm the reproductive system, may harm the health of the unborn child and may cause skin sensitisation. The product does not comply with the Cosmetic Products Regulation.",
      measures:
        "Type of economic operator to whom the measure(s) were ordered: Retailer. Category of measure(s): Withdrawal of the product from the market. Date of entry into force: 02/11/2026",
    },
    hu: {
      category: "Kozmetikumok",
      product: "Arckrém",
      risk: "Vegyi anyag",
      level: "Súlyos kockázat",
      danger:
        "Az összetevők listája szerint a termék 2-(4-terc-butilbenzil) propionaldehidet (BMHCA) tartalmaz, amely tilos a kozmetikai termékekben. A BMHCA károsíthatja a reproduktív rendszert, károsíthatja a születendő gyermek egészségét és bőrszenzibilizációt okozhat. A termék nem felel meg a kozmetikai termékekről szóló rendeletnek.",
      measures:
        "Az intézkedés(ek) végrehajtására kötelezett gazdasági szereplő típusa: Kiskereskedő. Intézkedés(ek) kategóriája: A termék kivonása a piacról. Hatálybalépés időpontja: 02/11/2026",
    },
  },
];
