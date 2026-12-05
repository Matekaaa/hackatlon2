import { geminiClient } from "@/lib/geminiKey";
import { assessClaim, type ClaimAnswers, type ClaimItem } from "@/lib/claim";
import { claimLetter, type LetterLang } from "@/lib/claimLetter";
import { requireUser } from "@/lib/server/auth";

// gemini-3.5-flash is on the Gemini API free tier. Override with GEMINI_MODEL.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";

// POST { item, answers, lang, letterLang, today }
//   -> { assessment, letter, check, source }.
// The route, deadlines and steps come from the rules in src/lib/claim.ts.
// Gemini does the language work: it checks whether the user's description
// fits the cause they picked, and rewrites the template letter naturally.
// Without GEMINI_API_KEY, or if Gemini fails, the template letter is returned
// with source "template" and the page says so.

type Check = { fits: boolean; note: string };

const schema = {
  type: "object",
  properties: {
    fits: {
      type: "boolean",
      description:
        "true if the description is consistent with the cause the user picked",
    },
    note: {
      type: "string",
      description:
        "Only if fits is false: one short, friendly sentence in the user's language saying what the description sounds like instead and why it matters. Empty otherwise.",
    },
    subject: { type: "string", description: "Letter subject, in the letter language" },
    body: { type: "string", description: "Letter body, formal, in the letter language" },
  },
  required: ["fits", "note", "subject", "body"],
};

const prompt = (
  item: ClaimItem,
  a: ClaimAnswers,
  route: string,
  letter: { subject: string; body: string },
  lang: string,
  letterLang: LetterLang,
) => `You help a consumer in Hungary with a problem with something they bought.
Item: ${item.name} (receipt line "${item.rawName}"), bought ${item.date} at ${item.store}.
The user picked the cause "${a.cause}" (fault = it stopped working or is defective by itself; accident = dropped, liquid, broken by an outside event; theft; changed_mind = nothing wrong, they want to return it).
Their description: """${a.description}"""
The app's rules chose the route "${route}".

1. Decide whether the description fits the cause they picked. If it clearly sounds like a different cause (e.g. they picked fault but wrote that they dropped it), set fits=false and write a note in ${lang === "hu" ? "Hungarian" : "English"}. If it fits or is unclear, fits=true and note="".
2. Rewrite this draft letter into clear, polite, formal ${letterLang === "hu" ? "Hungarian (Ön form)" : "British English"}. Turn the user's description into one or two tidy sentences in ${letterLang === "hu" ? "Hungarian" : "English"}, whatever language they wrote it in. Keep every legal reference, request, date, price and [bracketed] placeholder exactly as they are. Do not add any new legal claims, rights, deadlines or facts. Plain text, no markdown.

Draft subject: ${letter.subject}
Draft body:
${letter.body}`;

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  let item: ClaimItem, answers: ClaimAnswers, lang: string, letterLang: LetterLang, today: string;
  try {
    const b = await request.json();
    ({ item, answers } = b);
    lang = b.lang === "hu" ? "hu" : "en";
    letterLang = b.letterLang === "hu" ? "hu" : "en";
    today = /^\d{4}-\d{2}-\d{2}$/.test(b.today) ? b.today : new Date().toISOString().slice(0, 10);
    if (!item?.date || !item?.name || !answers?.cause) throw new Error();
  } catch {
    return Response.json({ code: "bad_request", error: "Missing item or answers." }, { status: 400 });
  }

  const assessment = assessClaim(item, answers, today);
  const template = claimLetter(item, answers, assessment, today, letterLang);
  const ai = geminiClient();
  if (!ai || !answers.description.trim()) {
    return Response.json({ assessment, letter: template, check: null, source: "template" });
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: "user", parts: [{ text: prompt(item, answers, assessment.route, template, lang, letterLang) }] }],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: schema,
        temperature: 0.2,
      },
    });
    const out = JSON.parse(response.text ?? "") as Check & { subject: string; body: string };
    // Keep the template if Gemini dropped any placeholder it was told to keep.
    const blanks = template.body.match(/\[[^\]]+\]/g) ?? [];
    const kept = blanks.every((x) => out.body?.includes(x));
    return Response.json({
      assessment,
      letter: kept && out.subject && out.body ? { subject: out.subject, body: out.body } : template,
      check: { fits: out.fits !== false, note: out.fits === false ? out.note : "" },
      source: kept ? "gemini" : "template",
      model: MODEL,
    });
  } catch (err) {
    console.error("Gemini claim help failed", err);
    return Response.json({ assessment, letter: template, check: null, source: "template" });
  }
}
