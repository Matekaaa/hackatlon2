// F6: consumable / durable / collectible, by product type, with the
// collectible rule in code (src/lib/classify.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isTwin, lineKind, type KindLine } from "../../src/lib/classify.ts";
import { sampleResult, samples } from "../../src/lib/samples.ts";

const r2023 = { date: "2023-06-01", currency: "HUF" };
const line = (rawName: string, price: number, category: string, extra: Partial<KindLine> = {}): KindLine => ({
  rawName,
  productName: "",
  category,
  quantity: 1,
  unitPrice: price,
  lineTotal: price,
  ...extra,
});

test("a cheap cable is a durable twin", () => {
  const k = lineKind(line("HDMI KABEL 2M", 3990, "tech", { kind: "durable" }), r2023);
  assert.equal(k.kind, "durable");
  assert.equal(isTwin(line("HDMI KABEL 2M", 3990, "tech"), r2023), true);
});

test("an everyday wine is a consumable", () => {
  assert.equal(lineKind(line("EGRI BIKAVER 0,75L", 2490, "groceries", { kind: "consumable", drink: true }), r2023).kind, "consumable");
  // Same without any Gemini fields: the word "bikaver" is not a wine word,
  // but "voros bor" is.
  assert.equal(lineKind(line("VOROSBOR 0,75L", 1990, "groceries"), r2023).kind, "consumable");
});

test("a wine with a vintage 5+ years before the purchase is a collectible", () => {
  const k = lineKind(line("SZEKSZARDI BOR 2015", 6990, "groceries", { kind: "consumable", drink: true, vintage: 2015 }), r2023);
  assert.deepEqual(k, { kind: "collectible", why: "vintage", vintage: 2015 });
});

test("a young vintage is a consumable by default, a collectible with minimum 0", () => {
  const l = line("ROZE BOR 2022", 2990, "groceries", { drink: true, vintage: 2022 });
  assert.equal(lineKind(l, r2023).kind, "consumable");
  assert.equal(lineKind(l, r2023, { vintageMinAge: 0 }).kind, "collectible");
});

test("an 18-year whisky under 30,000 Ft is a collectible by age", () => {
  const k = lineKind(line("WHISKY 18 EVES 0,7L", 24990, "groceries", { drink: true }), r2023);
  assert.deepEqual(k, { kind: "collectible", why: "age", ageYears: 18 });
  // "12 YO", "XO" is not an age.
  assert.equal(lineKind(line("SCOTCH 12 YO", 9990, "groceries"), r2023).why, "age");
  assert.equal(lineKind(line("KONYAK XO", 9990, "groceries"), r2023).kind, "consumable");
});

test("a bottle from 30,000 Ft with no year is a collectible by price; the setting moves it", () => {
  const l = line("PEZSGO BRUT", 35000, "groceries", { drink: true });
  assert.deepEqual(lineKind(l, r2023), { kind: "collectible", why: "price" });
  assert.equal(lineKind(l, r2023, { collectibleMinFt: 40000 }).kind, "consumable");
  const cheap = line("PEZSGO BRUT", 4990, "groceries", { drink: true });
  assert.equal(lineKind(cheap, r2023).kind, "consumable");
  assert.equal(lineKind(cheap, r2023, { collectibleMinFt: 4000 }).kind, "collectible");
  // Per bottle, not per line.
  const six = { ...line("PEZSGO BRUT", 4990, "groceries", { drink: true }), quantity: 6, lineTotal: 29940 };
  assert.equal(lineKind(six, r2023, { collectibleMinFt: 25000 }).kind, "consumable");
});

test("glasses in Drugstore with kind durable are a twin", () => {
  assert.equal(isTwin(line("SZEMUVEG", 89990, "drugstore", { kind: "durable" }), r2023), true);
  // Without Gemini's kind, Drugstore lines are consumables (old receipts).
  assert.equal(isTwin(line("SZEMUVEG", 89990, "drugstore"), r2023), false);
});

test("art in Collectibles is durable; a drink there is a collectible", () => {
  assert.equal(lineKind(line("FESTMENY OLAJ", 120000, "collectibles"), r2023).kind, "durable");
  assert.equal(lineKind(line("FESTMENY OLAJ", 120000, "collectibles", { kind: "durable" }), r2023).kind, "durable");
  // Gemini's "collectible" on a non-drink means kept, not a drink.
  assert.equal(lineKind(line("EZUST EMLEKERME", 45000, "collectibles", { kind: "collectible" }), r2023).kind, "durable");
  const cognac = lineKind(line("KONYAK VSOP", 12990, "collectibles"), r2023);
  assert.deepEqual(cognac, { kind: "collectible", why: "category" });
});

test("the regex fallback works without any Gemini fields", () => {
  const k = lineKind(line("TOKAJI ASZU 5P 2015 0,5L", 34990, "groceries"), r2023);
  assert.deepEqual(k, { kind: "collectible", why: "vintage", vintage: 2015 });
  // A pack size or product code is not a vintage.
  assert.equal(lineKind(line("TEJ 1000ML", 400, "groceries"), r2023).kind, "consumable");
  assert.equal(lineKind(line("BOROTVA 5DB", 1990, "drugstore"), r2023).kind, "consumable");
});

test("the user's fix wins", () => {
  const glasses = line("SZEMUVEG", 89990, "drugstore", { kind: "durable", kindEdited: true });
  assert.deepEqual(lineKind(glasses, r2023), { kind: "durable", why: "user" });
  const wine = line("TOKAJI ASZU 2015", 34990, "groceries", { kind: "consumable", kindEdited: true });
  assert.deepEqual(lineKind(wine, r2023), { kind: "consumable", why: "user" });
});

test("paid warranty, deposit and discount lines are never twins", () => {
  const notProduct = [
    line("GARANCIA +2 EV", 19990, "other", { warrantyYears: 2, kind: "durable" }),
    line("BETETDIJ 0,5L PALACK", 50, "other"),
    line("KEDVEZMENY", -500, "tech", { kind: "durable" }),
    line("LAPTOP", 299990, "tech", { coversLine: 0 }),
  ];
  for (const l of notProduct) {
    assert.equal(lineKind(l, r2023).why, "not_product", l.rawName);
    assert.equal(isTwin(l, r2023), false);
  }
  // Even a user fix does not make them twins.
  assert.equal(isTwin({ ...notProduct[0], kind: "durable", kindEdited: true }, r2023), false);
});

test("an old receipt shape with no new fields still classifies", () => {
  const old = { rawName: "LENOVO IDEAPAD 5 15", productName: "Lenovo laptop", quantity: 1, unitPrice: 279990, lineTotal: 279990, category: "tech" };
  assert.equal(lineKind(old, r2023).kind, "durable");
  const milk = { rawName: "TS TEJ 2,8% 1L", productName: "Milk", quantity: 1, unitPrice: 389, lineTotal: 389, category: "groceries" };
  assert.equal(lineKind(milk, r2023).kind, "consumable");
});

test("the samples split as the PRD acceptance asks", () => {
  const kindOf = (id: string, raw: string) => {
    const r = sampleResult(samples.find((s) => s.id === id)!);
    return lineKind(r.lines.find((l) => l.rawName === raw)!, r);
  };
  assert.deepEqual(kindOf("tesco", "TOKAJI ASZU 5P 2015 0,5L"), { kind: "collectible", why: "vintage", vintage: 2015 });
  assert.equal(kindOf("mediamarkt", "HDMI KABEL 2M").kind, "durable");
  assert.equal(kindOf("aruhaz", "OPTIKA SZEMUVEG KERET+LENCSE").kind, "durable");
  assert.equal(kindOf("aruhaz", "MICROLIFE DIGIT. LAZMERO").kind, "durable");
  assert.equal(kindOf("aruhaz", "EGRI BIKAVER 0,75L").kind, "consumable");
  assert.deepEqual(kindOf("aruhaz", "SINGLE MALT WHISKY 18 EVES 0,7L"), { kind: "collectible", why: "age", ageYears: 18 });
  assert.equal(kindOf("aruhaz", "IBUPROFEN 400MG 20X").kind, "consumable");
});

test("shipping and packaging fees are not products", () => {
  for (const n of ["SZALLITASI DIJ", "Shipping", "Csomagolasi dij", "Postakoltseg"])
    assert.equal(lineKind(line(n, 1490, "other"), r2023).why, "not_product");
});
