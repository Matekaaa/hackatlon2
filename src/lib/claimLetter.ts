// The claim letter, always in formal Hungarian (Ön), because it goes to a
// Hungarian shop or insurer. Built from the assessment, so it never claims a
// right the rules in claim.ts did not find. Personal details stay as
// [bracketed] blanks: the app does not collect or store them.
// Used as is without GEMINI_API_KEY; with a key, Gemini rewrites it more
// naturally (see /api/claim) but keeps the same claims and blanks.

import type { Assessment, ClaimAnswers, ClaimItem } from "./claim";

const huDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}. ${String(m).padStart(2, "0")}. ${String(d).padStart(2, "0")}.`;
};
const huFt = (n: number) =>
  `${Math.round(n).toLocaleString("hu-HU").replace(/ /g, " ")} Ft`;

const wishHu: Record<ClaimAnswers["wish"], string> = {
  repair: "kijavítását",
  replace: "kicserélését",
  refund: "kijavítását vagy kicserélését, ha ez nem lehetséges, a vételár visszatérítését",
  unsure: "kijavítását vagy kicserélését",
};

export function claimLetter(
  item: ClaimItem,
  a: ClaimAnswers,
  as: Assessment,
  today: string,
): { subject: string; body: string } {
  const bought = `${huDate(item.date)} napján az Önök ${item.store} üzletében vásárolt ${item.name} (a blokkon: ${item.rawName}, vételár: ${huFt(item.priceHuf)})`;
  const desc = a.description.trim() || "[a hiba rövid leírása]";
  const card =
    as.needsCard && a.card === "have"
      ? ", valamint a jótállási jegyet"
      : "";
  const cardMissing =
    as.needsCard && a.card !== "have"
      ? "\nA jótállási jegy nincs a birtokomban; a szerződés megkötését a mellékelt blokk igazolja.\n"
      : "";
  const record =
    "Kérem, hogy az igényemről vegyenek fel jegyzőkönyvet, és annak másolatát adják át részemre.";
  const sign = `\nKelt: [helység], ${huDate(today)}\n\nTisztelettel:\n[Az Ön neve]\n[Lakcím]\n[Telefonszám, e-mail]`;

  let subject: string;
  let to = `Tisztelt ${item.store}!`;
  let main: string;

  switch (as.route) {
    case "withdrawal":
      subject = `Elállási nyilatkozat – ${item.name}`;
      main = `Alulírott a 45/2014. (II. 26.) Korm. rendelet alapján ezúton elállok a ${bought} termékre kötött szerződéstől.\nRendelésszám: [rendelésszám]\nA termék kézhezvételének napja: [dátum]\n\nKérem a vételár visszatérítését a jogszabályban előírt 14 napon belül.`;
      break;
    case "store_policy":
      subject = `Termék visszavétele – ${item.name}`;
      main = `A ${bought} terméket szeretném visszavinni. Tudom, hogy üzletben vásárolt termékre nincs törvényes visszavételi kötelezettség, ezért kérdezem, hogy az Önök üzletpolitikája szerint van-e lehetőség a termék visszavételére vagy cseréjére. A termék sértetlen, eredeti csomagolásában van.`;
      break;
    case "insurance":
      subject = `Kárbejelentés – ${item.name}`;
      to = "Tisztelt Biztosító!";
      main = `Ezúton kárt jelentek be a ${bought} termékkel kapcsolatban.\nKötvényszám: [kötvényszám]\nA káresemény ideje: [dátum]\nA káresemény leírása: ${desc}\n${a.cause === "theft" ? "\nA lopásról rendőrségi feljelentést tettem, ügyszám: [ügyszám].\n" : ""}\nA termék tulajdonjogát és értékét a mellékelt vásárlási blokk igazolja.`;
      return {
        subject,
        body: `${to}\n\n${main}\n\nMelléklet: vásárlási blokk másolata${a.cause === "theft" ? ", rendőrségi feljelentés másolata" : ", fényképek a sérülésről"}.\n${sign}`,
      };
    case "expired":
      subject = `Méltányossági kérelem – ${item.name}`;
      main = `A ${bought} termék meghibásodott.\nA hiba leírása: ${desc}\n\nTudom, hogy a jótállási, illetve szavatossági idő lejárt, ezért méltányosságból kérem a termék kijavítását vagy a javítási költség részbeni átvállalását.`;
      break;
    default: {
      const kind =
        as.route === "legal"
          ? "kellékszavatossági"
          : as.route === "extended"
            ? "kiterjesztett jótállási"
            : "jótállási";
      subject = `${kind[0].toUpperCase()}${kind.slice(1)} igény bejelentése – ${item.name}`;
      const basis =
        as.route === "swap"
          ? "A hibát a vásárlástól számított három munkanapon belül jelzem, ezért a 151/2003. (IX. 22.) Korm. rendelet alapján kérem a termék kicserélését."
          : as.route === "legal"
            ? `Kellékszavatossági igényt érvényesítek (Ptk. 6:159. §), és kérem a termék ${wishHu[a.wish === "refund" ? "unsure" : a.wish]}.`
            : as.strongerRemedy
              ? `A terméket a jótállási idő alatt már ${a.repairs} alkalommal javították, ezért a 151/2003. (IX. 22.) Korm. rendelet alapján kérem a kicserélését, vagy ha ez nem lehetséges, a vételár visszatérítését.`
              : as.route === "extended"
                ? `A termékre vonatkozó kiterjesztett jótállás alapján kérem a termék ${wishHu[a.wish]}.`
                : `A termékre kötelező jótállás vonatkozik (151/2003. (IX. 22.) Korm. rendelet), ezért kérem a termék ${wishHu[a.wish]}.`;
      main = `Ezúton bejelentem, hogy a ${bought} termék meghibásodott.\nA hiba leírása: ${desc}\n\n${basis}${cardMissing ? `\n${cardMissing}` : "\n"}\n${record}`;
    }
  }
  return {
    subject,
    body: `${to}\n\n${main}\n\nMelléklet: vásárlási blokk másolata${card}.\n${sign}`,
  };
}
