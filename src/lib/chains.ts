// Store names as printed vary ("TESCO HIPERMARKET BUDAÖRS", "Tesco Global
// Zrt."). Known chains are shown under one name; anything else as printed,
// without its company form (Kft., Zrt.).
// The first nine are the chains in Árfigyelő (see the PRD, "Data sources").

const chains: [RegExp, string][] = [
  [/\btesco\b/i, "Tesco"],
  [/\bspar\b|\binterspar\b/i, "Spar"],
  [/\blidl\b/i, "Lidl"],
  [/\baldi\b/i, "Aldi"],
  [/\bauchan\b/i, "Auchan"],
  [/\bpenny\b/i, "Penny"],
  [/\brossmann\b/i, "Rossmann"],
  [/\bdm\b|\bdm-drogerie/i, "dm"],
  [/\bm[üu]ller\b/i, "Müller"],
  [/\bcba\b/i, "CBA"],
  [/\bcoop\b/i, "Coop"],
  [/\balza\b/i, "Alza"],
  [/media\s*markt/i, "MediaMarkt"],
  [/\bemag\b/i, "eMAG"],
  [/\bikea\b/i, "IKEA"],
  [/\bdecathlon\b/i, "Decathlon"],
  [/\bobi\b/i, "OBI"],
  [/\bpraktiker\b/i, "Praktiker"],
  [/\bkifli\b/i, "Kifli.hu"],
  [/\bpepco\b/i, "Pepco"],
  [/\bjysk\b/i, "JYSK"],
  [/\bh\s*&\s*m\b|\bhennes/i, "H&M"],
  [/\bdeichmann\b/i, "Deichmann"],
  [/\bhervis\b/i, "Hervis"],
  [/\bintersport\b/i, "Intersport"],
  [/\beuronics\b/i, "Euronics"],
  [/\blibri\b/i, "Libri"],
  [/\bmol\b/i, "MOL"],
  [/\bshell\b/i, "Shell"],
];

// Company forms are not part of a shop's name ("Kisbolt Kft." → "Kisbolt").
const companyForm = /[\s,]+(kft|zrt|nyrt|bt|kkt)\.?$/i;

// The brand a receipt belongs to, used everywhere stores are shown, searched
// or sorted: "Decathlon Budaörs" and "Decathlon Corvin" are both Decathlon.
export function chainName(store: string) {
  const s = store.normalize("NFC");
  return chains.find(([re]) => re.test(s))?.[1] ?? (s.replace(companyForm, "").trim() || s);
}
