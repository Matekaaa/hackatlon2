// F7: guarantee dates from the law (src/lib/warranty.ts): both end dates,
// the real IM list, used items, and the start from delivery.
import { test } from "node:test";
import assert from "node:assert/strict";
import { guaranteeFor, warrantyStage, type GuaranteeLine } from "../../src/lib/warranty.ts";

const line = (price: number, extra: Partial<GuaranteeLine> = {}): GuaranteeLine => ({
  rawName: "TERMEK",
  category: "tech",
  quantity: 1,
  unitPrice: price,
  lineTotal: price,
  kind: "durable",
  ...extra,
});

test("IM item 15 at 24,990 Ft: warranty 2 years and legal 2 years, both dates", () => {
  const g = guaranteeFor(line(24990, { imItem: 15 }), "2026-03-10", "HUF")!;
  assert.equal(g.baseType, "warranty");
  assert.equal(g.warrantyYears, 2);
  assert.equal(g.warrantyEnds, "2028-03-10");
  assert.equal(g.legalYears, 2);
  assert.equal(g.legalEnds, "2028-03-10");
  assert.equal(g.ends, "2028-03-10");
  assert.equal(g.imItem, 15);
  assert.equal(g.imEstimated, false);
});

test("above 250,000 Ft: warranty 3 years, legal 2", () => {
  const g = guaranteeFor(line(300000, { imItem: 16 }), "2026-03-10", "HUF")!;
  assert.equal(g.warrantyEnds, "2029-03-10");
  assert.equal(g.legalEnds, "2028-03-10");
  assert.equal(g.ends, "2029-03-10");
  assert.equal(g.years, 3);
});

test("not on the list at 50,000 Ft: legal guarantee only", () => {
  const g = guaranteeFor(line(50000, { imItem: 0, category: "fashion" }), "2026-03-10", "HUF")!;
  assert.equal(g.baseType, "legal");
  assert.equal(g.warrantyEnds, null);
  assert.equal(g.legalEnds, "2028-03-10");
});

test("on the list at 9,990 Ft: legal guarantee only", () => {
  const g = guaranteeFor(line(9990, { imItem: 38 }), "2026-03-10", "HUF")!;
  assert.equal(g.baseType, "legal");
  assert.equal(g.warrantyEnds, null);
});

test("glasses in Drugstore on the IM list get the warranty", () => {
  const g = guaranteeFor(line(89990, { category: "drugstore", imItem: 33 }), "2026-11-20", "HUF")!;
  assert.equal(g.baseType, "warranty");
  assert.equal(g.warrantyEnds, "2028-11-20");
});

test("a used item: no warranty, legal guarantee 1 year", () => {
  const g = guaranteeFor(line(129990, { imItem: 2, used: true }), "2026-03-10", "HUF")!;
  assert.equal(g.warrantyEnds, null);
  assert.equal(g.baseType, "legal");
  assert.equal(g.legalYears, 1);
  assert.equal(g.legalEnds, "2027-03-10");
  assert.equal(g.used, true);
});

test("dates start at delivery when known; a line's delivery beats the receipt's", () => {
  const fromPurchase = guaranteeFor(line(24990, { imItem: 15 }), "2026-03-10", "HUF")!;
  assert.equal(fromPurchase.startFrom, "purchase");
  const fromReceipt = guaranteeFor(line(24990, { imItem: 15 }), "2026-03-10", "HUF", undefined, "2026-03-14")!;
  assert.equal(fromReceipt.start, "2026-03-14");
  assert.equal(fromReceipt.startFrom, "delivery");
  assert.equal(fromReceipt.warrantyEnds, "2028-03-14");
  assert.equal(fromReceipt.legalEnds, "2028-03-14");
  const fromLine = guaranteeFor(
    line(24990, { imItem: 15, deliveredOn: "2026-03-20" }),
    "2026-03-10",
    "HUF",
    undefined,
    "2026-03-14",
  )!;
  assert.equal(fromLine.start, "2026-03-20");
  assert.equal(fromLine.ends, "2028-03-20");
});

test("extended years are still added after the statutory period", () => {
  const g = guaranteeFor(
    line(329990, { imItem: 15, extraWarranty: { years: 3, source: "receipt" } }),
    "2023-12-20",
    "HUF",
  )!;
  assert.equal(g.type, "extended");
  assert.equal(g.years, 6);
  assert.equal(g.ends, "2029-12-20");
  assert.equal(g.warrantyEnds, "2026-12-20");
  assert.equal(g.legalEnds, "2025-12-20");
});

test("an old receipt without imItem falls back to the category, labelled estimated", () => {
  const old = { rawName: "TV", category: "tech", quantity: 1, unitPrice: 189990, lineTotal: 189990 };
  const g = guaranteeFor(old, "2026-03-10", "HUF")!;
  assert.equal(g.imEstimated, true);
  assert.equal(g.baseType, "warranty");
  const shoes = { ...old, rawName: "SNEAKER", category: "fashion" };
  const s = guaranteeFor(shoes, "2026-03-10", "HUF")!;
  assert.equal(s.imEstimated, true);
  assert.equal(s.baseType, "legal");
});

test("consumables get no guarantee date; collectibles do, unless moved to Valuables by hand", () => {
  assert.equal(guaranteeFor(line(389, { category: "groceries", kind: "consumable" }), "2026-03-10", "HUF"), null);
  const tokaji = line(34990, { rawName: "TOKAJI ASZU 5P 2015 0,5L", category: "collectibles", kind: "collectible", drink: true, vintage: 2015 });
  assert.equal(guaranteeFor(tokaji, "2023-12-20", "HUF")?.legalEnds, "2025-12-20");
  const wine = line(2490, { rawName: "EGRI BIKAVER 0,75L", category: "groceries", kind: "durable", kindEdited: true, drink: true, madeValuable: true });
  assert.equal(guaranteeFor(wine, "2026-03-10", "HUF"), null);
  assert.equal(guaranteeFor(wine, "2026-03-10", "HUF", undefined, null, { collectibleGuarantee: true })?.type, "legal");
});

test("expiring soon means under a month left, nothing else (the tag colour and the filter share it)", () => {
  const today = "2026-12-06";
  assert.equal(warrantyStage("2024-12-20", "2026-12-20", today), "soon"); // 14 days left
  assert.equal(warrantyStage("2024-12-20", "2027-01-05", today), "soon"); // just under a month
  // Over 90% of a 2-year guarantee gone, but two months left: not soon.
  assert.equal(warrantyStage("2025-02-06", "2027-02-06", today), "half");
  assert.equal(warrantyStage("2025-12-06", "2027-12-06", today), "ok");
  assert.equal(warrantyStage("2024-12-01", "2026-12-01", today), "expired");
});
