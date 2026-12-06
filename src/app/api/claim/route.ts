import { geminiClient, isQuotaError } from "@/lib/geminiKey";
import { CLAIM_MODEL, CLAIM_THINKING } from "@/lib/geminiModels";
import { assessClaim, type ClaimAnswers, type ClaimItem } from "@/lib/claim";
import { claimLetter, type LetterLang } from "@/lib/claimLetter";
import { requireUser } from "@/lib/server/auth";

// Gemini can take several seconds. Without Fluid compute Vercel's default
// limit is 10 s, which cuts the call off with a plain-text 504.
export const maxDuration = 60;

// POST { item, answers, lang, letterLang, today }
//   -> { assessment, letter, check, source }.
// The route, deadlines and steps come from the rules in src/lib/claim.ts.
// Gemini does the language work: it checks whether the user's description
// fits the cause they picked, and rewrites the template letter naturally.
// Without GEMINI_API_KEY, or if Gemini fails, the template letter is returned
// with source "template" and a reason ("no_key" | "quota" | "error" |
// "placeholders"), and the page says which.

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
${a.description.trim() ? `Their description: """${a.description}"""` : "They gave no description."}
The app's rules chose the route "${route}".

1. ${a.description.trim() ? "Decide" : "There is no description, so set fits=true and note=\"\". Otherwise you would decide"} whether the description fits the cause they picked. If it clearly sounds like a different cause (e.g. they picked fault but wrote that they dropped it), set fits=false and write a note in ${lang === "hu" ? "Hungarian" : "English"}. If it fits or is unclear, fits=true and note="".
2. Rewrite this draft letter into clear, polite, formal ${letterLang === "hu" ? "Hungarian (Ön form)" : "British English"}. ${a.description.trim() ? `Turn the user's description into one or two tidy sentences in ${letterLang === "hu" ? "Hungarian" : "English"}, whatever language they wrote it in.` : "Do not invent a description of the problem."} Keep every legal reference, request, date, price and [bracketed] placeholder exactly as they are. Do not add any new legal claims, rights, deadlines or facts. Plain text, no markdown.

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
  if (!ai) {
    return Response.json({ assessment, letter: template, check: null, source: "template", reason: "no_key" });
  }
  const described = answers.description.trim() !== "";

  try {
    const response = await ai.models.generateContent({
      model: CLAIM_MODEL,
      contents: [{ role: "user", parts: [{ text: prompt(item, answers, assessment.route, template, lang, letterLang) }] }],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: schema,
        temperature: 0.2,
        thinkingConfig: CLAIM_THINKING,
      },
    });
    const out = JSON.parse(response.text ?? "") as Check & { subject: string; body: string };
    // Keep the template if Gemini dropped any placeholder it was told to keep.
    const blanks = template.body.match(/\[[^\]]+\]/g) ?? [];
    const kept = blanks.every((x) => out.body?.includes(x));
    const polished = kept && !!out.subject && !!out.body;
    return Response.json({
      assessment,
      letter: polished ? { subject: out.subject, body: out.body } : template,
      check: described
        ? { fits: out.fits !== false, note: out.fits === false ? out.note : "" }
        : { fits: true, note: "" },
      source: polished ? "gemini" : "template",
      ...(polished ? { model: CLAIM_MODEL } : { reason: "placeholders" }),
    });
  } catch (err) {
    console.error("Gemini claim help failed", err);
    const reason = isQuotaError(err) ? "quota" : "error";
    return Response.json({ assessment, letter: template, check: null, source: "template", reason });
  }
}
