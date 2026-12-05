// The claim letter, in English (the default) or formal Hungarian (Ön), which
// a Hungarian shop or insurer may prefer. Built from the assessment, so it never claims a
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

export type LetterLang = "en" | "hu";
export type Letter = { subject: string; body: string };

export function claimLetter(
  item: ClaimItem,
  a: ClaimAnswers,
  as: Assessment,
  today: string,
  lang: LetterLang = "en",
): Letter {
  return lang === "hu" ? huLetter({ ...item, name: item.nameHu || item.name }, a, as, today) : enLetter(item, a, as, today);
}

function huLetter(
  item: ClaimItem,
  a: ClaimAnswers,
  as: Assessment,
  today: string,
): Letter {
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

// ---- English ----

const enDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`));

const wishEn: Record<ClaimAnswers["wish"], string> = {
  repair: "repaired",
  replace: "replaced",
  refund: "repaired or replaced, or if that is not possible, for a refund",
  unsure: "repaired or replaced",
};

function enLetter(item: ClaimItem, a: ClaimAnswers, as: Assessment, today: string): Letter {
  const bought = `the ${item.name} I bought at your ${item.store} store on ${enDate(item.date)} (receipt line: ${item.rawName}, price: ${huFt(item.priceHuf)})`;
  const desc = a.description.trim() || "[short description of the fault]";
  const card = as.needsCard && a.card === "have" ? " and the warranty card" : "";
  const cardMissing =
    as.needsCard && a.card !== "have"
      ? "\nI do not have the warranty card; the attached receipt proves the purchase.\n"
      : "";
  const record = "Please record my claim in writing (jegyzőkönyv) and give me a copy.";
  const sign = `\nPlace and date: [place], ${enDate(today)}\n\nYours faithfully,\n[Your name]\n[Address]\n[Phone, email]`;
  let to = `Dear ${item.store},`;
  let subject: string;
  let main: string;

  switch (as.route) {
    case "withdrawal":
      subject = `Notice of withdrawal – ${item.name}`;
      main = `Under Government Decree 45/2014 (II. 26.), I hereby withdraw from the contract for ${bought}.\nOrder number: [order number]\nDate I received the goods: [date]\n\nPlease refund the purchase price within 14 days, as the decree requires.`;
      break;
    case "store_policy":
      subject = `Return of an item – ${item.name}`;
      main = `I would like to return ${bought}. I understand that shops have no legal obligation to take back items bought in store, so I am asking whether your return policy allows a return or exchange. The item is undamaged and in its original packaging.`;
      break;
    case "insurance":
      subject = `Claim notification – ${item.name}`;
      to = "Dear Sir or Madam,";
      main = `I am writing to report a loss concerning ${bought.replace("your ", "the ")}.\nPolicy number: [policy number]\nDate of the incident: [date]\nWhat happened: ${desc}\n${a.cause === "theft" ? "\nI have reported the theft to the police, case number: [case number].\n" : ""}\nThe attached receipt proves my ownership and the value of the item.`;
      return {
        subject,
        body: `${to}\n\n${main}\n\nAttached: copy of the receipt${a.cause === "theft" ? ", copy of the police report" : ", photos of the damage"}.\n${sign}`,
      };
    case "expired":
      subject = `Goodwill request – ${item.name}`;
      main = `${bought[0].toUpperCase()}${bought.slice(1)} has developed a fault.\nDescription of the fault: ${desc}\n\nI understand that the warranty and legal guarantee periods have ended, so I am asking, as a gesture of goodwill, for the product to be repaired or for a contribution to the repair cost.`;
      break;
    default: {
      const kind =
        as.route === "legal" ? "Legal guarantee" : as.route === "extended" ? "Extended warranty" : "Warranty";
      subject = `${kind} claim – ${item.name}`;
      const basis =
        as.route === "swap"
          ? "As I am reporting the fault within three working days of purchase, I ask for the product to be replaced, under Government Decree 151/2003 (IX. 22.)."
          : as.route === "legal"
            ? `I am making a claim under the legal guarantee (kellékszavatosság, Civil Code 6:159) and ask for the product to be ${wishEn[a.wish === "refund" ? "unsure" : a.wish]}.`
            : as.strongerRemedy
              ? `The product has already been repaired ${a.repairs} times under warranty, so under Government Decree 151/2003 (IX. 22.) I ask for it to be replaced or, if that is not possible, for a refund.`
              : as.route === "extended"
                ? `Under the extended warranty for this product, I ask for it to be ${wishEn[a.wish]}.`
                : `This product is covered by the mandatory warranty (kötelező jótállás, Government Decree 151/2003 (IX. 22.)), so I ask for it to be ${wishEn[a.wish]}.`;
      main = `I am writing to report that ${bought} has developed a fault.\nDescription of the fault: ${desc}\n\n${basis}${cardMissing ? `\n${cardMissing}` : "\n"}\n${record}`;
    }
  }
  return { subject, body: `${to}\n\n${main}\n\nAttached: copy of the receipt${card}.\n${sign}` };
}
