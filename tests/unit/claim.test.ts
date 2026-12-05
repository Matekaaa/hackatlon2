import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addWorkingDays,
  assessClaim,
  asksForCard,
  type ClaimAnswers,
  type ClaimItem,
} from "../../src/lib/claim.ts";

// Bought on Friday 4 Dec 2026.
const tv: ClaimItem = {
  name: "Samsung 55\" UHD TV",
  rawName: "SAMSUNG 55 UHD TV",
  store: "Tesco Hipermarket Budaörs",
  date: "2026-12-04",
  priceHuf: 189_990,
  guaranteeType: "warranty",
  guaranteeEnds: "2028-12-04",
  baseType: "warranty",
  baseEnds: "2028-12-04",
};
const cable: ClaimItem = {
  ...tv,
  name: "USB-C cable 1 m",
  rawName: "USB-C KABEL 1M",
  priceHuf: 2_990,
  guaranteeType: "legal",
  baseType: "legal",
};
const fault: ClaimAnswers = {
  description: "Screen stays black",
  cause: "fault",
  channel: "store",
  wish: "unsure",
  repairs: 0,
};

test("addWorkingDays skips the weekend", () => {
  assert.equal(addWorkingDays("2026-12-04", 3), "2026-12-09"); // Fri -> Wed
  assert.equal(addWorkingDays("2026-12-07", 3), "2026-12-10"); // Mon -> Thu
});

test("a fault within 3 working days on a warranty item means replacement", () => {
  const a = assessClaim(tv, fault, "2026-12-08");
  assert.equal(a.route, "swap");
  assert.equal(a.strongerRemedy, true);
  assert.equal(a.sellerMustProve, true);
  assert.deepEqual(a.deadlines[0], { kind: "swap", date: "2026-12-09" });
});

test("after the swap window a warranty fault goes to repair first", () => {
  const a = assessClaim(tv, fault, "2027-03-01");
  assert.equal(a.route, "warranty");
  assert.equal(a.strongerRemedy, false);
  assert.ok(a.steps.includes("claim_repair_first"));
  assert.ok(!a.deadlines.some((d) => d.kind === "swap"));
});

test("three earlier repairs allow asking for replacement or refund", () => {
  const a = assessClaim(tv, { ...fault, repairs: 3 }, "2027-03-01");
  assert.equal(a.strongerRemedy, true);
  assert.ok(a.steps.includes("claim_repairs_refund"));
});

test("warranty card is asked from 50,000 Ft on mandatory warranty only", () => {
  assert.equal(asksForCard(tv), true);
  assert.equal(asksForCard({ ...tv, priceHuf: 24_990 }), false);
  assert.equal(asksForCard({ ...cable, priceHuf: 60_000 }), false);
  const a = assessClaim(tv, { ...fault, card: "missing" }, "2027-03-01");
  assert.ok(a.documents.includes("card_missing"));
});

test("legal guarantee: seller must prove in year one, buyer after", () => {
  const early = assessClaim(cable, fault, "2027-06-01");
  assert.equal(early.route, "legal");
  assert.equal(early.sellerMustProve, true);
  const late = assessClaim(cable, fault, "2028-01-10");
  assert.equal(late.sellerMustProve, false);
  assert.ok(late.steps.includes("legal_show_fault"));
});

test("changed mind: online within 14 days is a withdrawal, else store policy", () => {
  const online = { ...fault, cause: "changed_mind" as const, channel: "online" as const };
  assert.equal(assessClaim(tv, online, "2026-12-14").route, "withdrawal");
  assert.equal(assessClaim(tv, online, "2026-12-20").route, "store_policy");
  assert.equal(assessClaim(tv, { ...online, channel: "store" }, "2026-12-05").route, "store_policy");
});

test("accident and theft go to insurance, theft starts with the police", () => {
  assert.equal(assessClaim(tv, { ...fault, cause: "accident" }, "2027-01-01").route, "insurance");
  const theft = assessClaim(tv, { ...fault, cause: "theft" }, "2027-01-01");
  assert.equal(theft.route, "insurance");
  assert.equal(theft.steps[0], "theft_police");
});

test("no guarantee left means expired", () => {
  assert.equal(assessClaim(tv, fault, "2029-01-01").route, "expired");
});

test("in the extra years the extended warranty's own terms apply", () => {
  const extended = { ...tv, guaranteeType: "extended" as const, guaranteeEnds: "2030-12-04" };
  const a = assessClaim(extended, fault, "2029-03-01");
  assert.equal(a.route, "extended");
  assert.equal(a.steps[0], "extended_terms");
  // Inside the statutory years the statutory rules still apply, and the
  // statutory end shows before the end of all cover.
  const early = assessClaim(extended, fault, "2027-03-01");
  assert.equal(early.route, "warranty");
  assert.deepEqual(
    early.deadlines.map((d) => d.kind),
    ["statutory", "guarantee"],
  );
});

test("letter is English by default and Hungarian on request, with blanks", async () => {
  const { claimLetter } = await import("../../src/lib/claimLetter.ts");
  const answers = { ...fault, card: "missing" as const };
  const as = assessClaim(tv, answers, "2027-03-01");
  const en = claimLetter({ ...tv, nameHu: "Samsung 55\" UHD tévé" }, answers, as, "2027-03-01");
  assert.match(en.subject, /^Warranty claim – Samsung 55" UHD TV$/);
  assert.match(en.body, /mandatory warranty \(kötelező jótállás/);
  assert.match(en.body, /I do not have the warranty card/);
  assert.match(en.body, /\[Your name\]/);
  const hu = claimLetter({ ...tv, nameHu: "Samsung 55\" UHD tévé" }, answers, as, "2027-03-01", "hu");
  assert.match(hu.subject, /^Jótállási igény bejelentése – Samsung 55" UHD tévé$/);
  assert.match(hu.body, /jótállási jegy nincs a birtokomban/);
  assert.match(hu.body, /\[Az Ön neve\]/);
});

test("withdrawal, swap and presumption count from the delivery date when set", () => {
  // Ordered online Fri 4 Dec 2026, delivered Thu 10 Dec 2026.
  const online: ClaimItem = { ...tv, deliveredOn: "2026-12-10" };
  const fault: ClaimAnswers = { description: "", cause: "fault", channel: "online", wish: "replace", repairs: 0 };
  const a = assessClaim(online, fault, "2026-12-14");
  // 3 working days from Thu 10 Dec: Tue 15 Dec. From the purchase it would be Wed 9 Dec.
  assert.equal(a.route, "swap");
  assert.ok(a.deadlines.some((d) => d.kind === "swap" && d.date === "2026-12-15"));
  assert.ok(a.deadlines.some((d) => d.kind === "withdrawal" && d.date === "2026-12-24"));
  const mind: ClaimAnswers = { ...fault, cause: "changed_mind", unused: true };
  // 20 Dec is 16 days after purchase but 10 days after delivery: still in time.
  assert.equal(assessClaim(online, mind, "2026-12-20").route, "withdrawal");
  assert.equal(assessClaim({ ...online, deliveredOn: null }, mind, "2026-12-20").route, "store_policy");
  const legal = assessClaim({ ...cable, deliveredOn: "2026-12-10" }, { ...fault, channel: "store" }, "2027-12-08");
  assert.ok(legal.deadlines.some((d) => d.kind === "presumption" && d.date === "2027-12-10"));
});

test("F11: return countdown runs 14 days from delivery, then turns grey for a week", async () => {
  const { returnWindow, arukeresoUrl } = await import("../../src/lib/claim.ts");
  assert.equal(returnWindow(null, "2026-12-05"), null);
  assert.deepEqual(returnWindow("2026-12-01", "2026-12-05"), { ends: "2026-12-15", daysLeft: 10, level: "ok" });
  assert.equal(returnWindow("2026-12-01", "2026-12-08")!.level, "soon"); // 7 left
  assert.equal(returnWindow("2026-12-01", "2026-12-12")!.level, "urgent"); // 3 left
  assert.deepEqual(returnWindow("2026-12-01", "2026-12-15"), { ends: "2026-12-15", daysLeft: 0, level: "urgent" });
  assert.equal(returnWindow("2026-12-01", "2026-12-16")!.level, "expired");
  assert.equal(returnWindow("2026-12-01", "2026-12-23"), null);
  assert.equal(
    arukeresoUrl("Sony WH-1000XM5 fejhallgató"),
    "https://www.arukereso.hu/CategorySearch.php?st=Sony+WH-1000XM5+fejhallgat%C3%B3",
  );
});
