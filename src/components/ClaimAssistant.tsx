"use client";

// The claim assistant, at /warranties/help. Without an item it first asks
// which one (optionally limited to a category, ?c=slug); with one
// (?r=receiptId&i=index) it asks a few questions, then shows the route, deadlines, next steps, what to
// bring and a Hungarian letter. The rules run here at once (src/lib/claim.ts);
// /api/claim adds Gemini's check of the description and a polished letter.

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useT } from "./useT";
import { useMoney } from "./useMoney";
import { fmtDate, itemName } from "@/lib/i18n";
import { allItems, todayIso } from "@/lib/spending";
import { getGuaranteeOpts, useReceipts } from "@/lib/store";
import { convert, FALLBACK_RATES } from "@/lib/currency";
import { guaranteeFor } from "@/lib/warranty";
import {
  addYears,
  assessClaim,
  asksForCard,
  daysBetween,
  type Card,
  type Cause,
  type Channel,
  type ClaimAnswers,
  type ClaimItem,
  type Wish,
} from "@/lib/claim";
import { claimLetter, type LetterLang } from "@/lib/claimLetter";
import ClaimItemPicker from "./ClaimItemPicker";
import Icon, { type IconName } from "./Icon";

const card =
  "rounded-[18px] bg-cell shadow-card p-5";

// The route card is the page's lead: the same card surface as the cards below it, with an
// icon badge that carries the tone (green = the law is on your side, amber = depends on a
// contract or policy, grey = no cover left).
const routeTone: Record<string, { icon: IconName; badge: string }> = {
  swap: { icon: "check", badge: "bg-tint-soft text-tint" },
  withdrawal: { icon: "check", badge: "bg-tint-soft text-tint" },
  warranty: { icon: "shield", badge: "bg-tint-soft text-tint" },
  legal: { icon: "shield", badge: "bg-tint-soft text-tint" },
  extended: { icon: "shield", badge: "bg-tint-soft text-tint" },
  insurance: { icon: "doc", badge: "bg-warn-soft text-warn" },
  store_policy: { icon: "tag", badge: "bg-warn-soft text-warn" },
  expired: { icon: "close", badge: "bg-fill text-label-2" },
};

type Letter = { subject: string; body: string };
type Help = {
  letter: Letter;
  check: { fits: boolean; note: string } | null;
  source: "gemini" | "template";
  model?: string;
  // Why the template was kept, when it was.
  reason?: "no_key" | "quota" | "error" | "placeholders";
};

function Choice<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | undefined;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`rounded-full border px-4 py-1.5 text-sm transition ${
            value === o.value
              ? "border-tint bg-tint text-white dark:text-black"
              : "border-sep hover:bg-fill-2"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-sep pt-4 first:border-0 first:pt-0">
      <h3 className="font-semibold">{title}</h3>
      {hint && <p className="text-sm text-label-2">{hint}</p>}
      {children}
    </div>
  );
}

export default function ClaimAssistant() {
  const params = useSearchParams();
  const { t, lang } = useT();
  const { fmt } = useMoney();
  const receipts = useReceipts();
  const receiptId = params.get("r") ?? "";
  const index = Number(params.get("i"));

  const line = useMemo(
    () => allItems(receipts).find((l) => l.receiptId === receiptId && l.index === index),
    [receipts, receiptId, index],
  );

  // What the rules need to know about the item.
  const item: ClaimItem | null = useMemo(() => {
    if (!line?.date) return null;
    const unit = line.unitPrice || line.lineTotal / (line.quantity || 1);
    const g = guaranteeFor(line, line.date, line.currency ?? "HUF", undefined, line.receiptDeliveredOn, getGuaranteeOpts());
    const baseEnds = g ? addYears(g.start, g.years - g.extraYears) : null;
    return {
      name: line.productName || line.rawName,
      nameHu: line.productNameHu || line.rawName,
      rawName: line.rawName,
      store: line.store ?? "",
      date: line.date,
      deliveredOn: line.deliveredOn || line.receiptDeliveredOn || null,
      used: !!line.used,
      priceHuf: Math.round(convert(unit, line.currency ?? "HUF", "HUF", FALLBACK_RATES)),
      guaranteeType: g?.type ?? null,
      guaranteeEnds: g?.ends ?? null,
      baseType: g?.baseType ?? null,
      baseEnds,
    };
  }, [line]);

  const [description, setDescription] = useState("");
  // "Stolen or damaged?" on a collectible opens this with ?cause=theft.
  const causeParam = params.get("cause");
  const [cause, setCause] = useState<Cause | undefined>(
    causeParam === "theft" || causeParam === "accident" || causeParam === "fault" || causeParam === "changed_mind"
      ? causeParam
      : undefined,
  );
  const [channel, setChannel] = useState<Channel>();
  const [wish, setWish] = useState<Wish>();
  const [repairs, setRepairs] = useState(0);
  const [cardAnswer, setCardAnswer] = useState<Card>();
  const [unused, setUnused] = useState<boolean>();
  const [submitted, setSubmitted] = useState(false);
  const [help, setHelp] = useState<Help | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [letterText, setLetterText] = useState("");
  // English by default; Hungarian is one tap away, as shops may prefer it.
  const [letterLang, setLetterLang] = useState<LetterLang>(lang);

  // The clock is only read once there is an item to assess.
  const today = item ? todayIso() : "";
  const showCard = !!item && cause === "fault" && asksForCard(item);
  const showUnused = cause === "changed_mind" && channel === "online";
  const showWish = cause === "fault";
  const showRepairs = cause === "fault";
  const ready =
    !!cause &&
    !!channel &&
    (!showWish || !!wish) &&
    (!showCard || !!cardAnswer) &&
    (!showUnused || unused !== undefined);

  const answers: ClaimAnswers | null = ready
    ? {
        description,
        cause: cause!,
        channel: channel!,
        wish: wish ?? "unsure",
        repairs,
        card: showCard ? cardAnswer : undefined,
        unused: showUnused ? unused : undefined,
      }
    : null;
  const assessment = submitted && item && answers ? assessClaim(item, answers, today) : null;

  // Show the template letter at once, then ask the server for Gemini's
  // check of the description and a polished letter.
  function requestLetter(ll: LetterLang) {
    if (!item || !answers) return;
    const local = claimLetter(item, answers, assessClaim(item, answers, today), today, ll);
    setLetterLang(ll);
    setHelp((h) => ({ letter: local, check: h?.check ?? null, source: "template" }));
    setLetterText(`${local.subject}\n\n${local.body}`);
    setLoading(true);
    fetch("/api/claim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ item, answers, lang, letterLang: ll, today }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res: Help | null) => {
        if (!res) {
          setHelp((h) => (h ? { ...h, source: "template", reason: "error" } : h));
          return;
        }
        setHelp((h) => ({ ...res, check: res.check ?? h?.check ?? null }));
        setLetterText(`${res.letter.subject}\n\n${res.letter.body}`);
      })
      .catch(() => setHelp((h) => (h ? { ...h, source: "template", reason: "error" } : h)))
      .finally(() => setLoading(false));
  }

  function submit() {
    if (!item || !answers) return;
    setSubmitted(true);
    setHelp(null);
    requestLetter(letterLang);
  }

  // No item chosen yet: ask which one.
  if (!params.get("r")) return <ClaimItemPicker category={params.get("c")} />;

  if (!line || !item) {
    return (
      <section className={`${card} text-center`}>
        <p className="text-label-2 dark:text-label-3">
          {receipts.length === 0 ? t.claim.loading : t.claim.notFound}
        </p>
        <Link href="/warranties/help" className="mt-3 inline-block text-tint underline">
          {t.claim.pickAnother}
        </Link>
      </section>
    );
  }

  const name = itemName(line, lang);
  const days = daysBetween(item.date, today);
  const inDays = (date: string) => t.claim.inDays(daysBetween(today, date));

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-sm text-label-2">
          <Link href="/warranties/help" className="hover:underline">
            {t.claim.title}
          </Link>{" "}
          ·{" "}
          <Link href="/warranties/help" className="text-tint hover:underline">
            {t.claim.pickAnother}
          </Link>
        </p>
        <h1 className="mt-1 text-large-title">{name}</h1>
        <p className="mt-1 text-sm text-label-2">
          {line.store}, {fmtDate(item.date, lang)} · {fmt(line.lineTotal, line.currency)} ·{" "}
          {t.claim.daysSince(days)}
        </p>
        <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">{t.claim.intro}</p>
      </section>

      {!submitted ? (
        <form
          className={`${card} flex flex-col gap-4`}
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) submit();
          }}
        >
          <Question title={t.claim.qCause}>
            <Choice
              label={t.claim.qCause}
              value={cause}
              onChange={setCause}
              options={(["fault", "accident", "theft", "changed_mind"] as Cause[]).map((c) => ({
                value: c,
                label: t.claim.cause[c],
              }))}
            />
          </Question>

          <Question title={t.claim.qWhat} hint={t.claim.qWhatHint}>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder={t.claim.qWhatPlaceholder}
              className="mt-2 w-full rounded-[10px] bg-fill outline-none focus-visible:ring-2 focus-visible:ring-tint px-3 py-2"
            />
          </Question>

          <Question title={t.claim.qChannel}>
            <Choice
              label={t.claim.qChannel}
              value={channel}
              onChange={setChannel}
              options={(["store", "online"] as Channel[]).map((c) => ({ value: c, label: t.claim.channel[c] }))}
            />
          </Question>

          {showWish && (
            <Question title={t.claim.qWish}>
              <Choice
                label={t.claim.qWish}
                value={wish}
                onChange={setWish}
                options={(["repair", "replace", "refund", "unsure"] as Wish[]).map((w) => ({
                  value: w,
                  label: t.claim.wish[w],
                }))}
              />
            </Question>
          )}

          {showRepairs && (
            <Question title={t.claim.qRepairs}>
              <Choice
                label={t.claim.qRepairs}
                value={repairs}
                onChange={setRepairs}
                options={[0, 1, 2, 3].map((n) => ({ value: n, label: t.claim.repairs(n) }))}
              />
            </Question>
          )}

          {showCard && (
            <Question title={t.claim.qCard} hint={t.claim.qCardHint}>
              <Choice
                label={t.claim.qCard}
                value={cardAnswer}
                onChange={setCardAnswer}
                options={(["have", "missing", "unsure"] as Card[]).map((c) => ({ value: c, label: t.claim.card[c] }))}
              />
            </Question>
          )}

          {showUnused && (
            <Question title={t.claim.qUnused}>
              <Choice
                label={t.claim.qUnused}
                value={unused === undefined ? undefined : unused ? "yes" : "no"}
                onChange={(v) => setUnused(v === "yes")}
                options={[
                  { value: "yes", label: t.claim.yes },
                  { value: "no", label: t.claim.no },
                ]}
              />
            </Question>
          )}

          <button
            type="submit"
            disabled={!ready}
            className="self-start rounded-full pressable bg-tint px-6 py-2.5 text-white hover:brightness-110 dark:text-black disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t.claim.submit}
          </button>
        </form>
      ) : (
        assessment && (
          <>
            <section className={`${card} flex gap-4`}>
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-full ${routeTone[assessment.route].badge}`}
              >
                <Icon name={routeTone[assessment.route].icon} size={22} strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <h2 className="text-xl font-semibold">{t.claim.route[assessment.route].title}</h2>
                <p className="mt-1 text-label-2">{t.claim.route[assessment.route].text}</p>
                {assessment.sellerMustProve && (
                  <p className="mt-3 flex items-start gap-1.5 text-sm font-medium">
                    <Icon name="check" size={16} strokeWidth={2.25} className="mt-0.5 text-tint" />
                    {t.claim.sellerProves}
                  </p>
                )}
                {assessment.strongerRemedy && assessment.route !== "swap" && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm font-medium">
                    <Icon name="check" size={16} strokeWidth={2.25} className="mt-0.5 text-tint" />
                    {t.claim.stronger}
                  </p>
                )}
              </div>
            </section>

            {help?.check && !help.check.fits && help.check.note && (
              <section className="rounded-[18px] bg-warn-soft p-4 text-sm text-label">
                <p className="font-semibold">{t.claim.checkTitle}</p>
                <p className="mt-1">{help.check.note}</p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="mt-2 font-medium underline"
                >
                  {t.claim.again}
                </button>
              </section>
            )}

            {assessment.deadlines.length > 0 && (
              <section className={card}>
                <h2 className="font-semibold">⏰ {t.claim.deadlinesTitle}</h2>
                <ul className="mt-2 divide-y divide-sep/70">
                  {assessment.deadlines.map((d) => (
                    <li key={d.kind} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                      <span>{t.claim.deadline[d.kind]}</span>
                      <span className="font-medium whitespace-nowrap">
                        {fmtDate(d.date, lang)}{" "}
                        <span className="font-normal text-label-2">({inDays(d.date)})</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className={card}>
              <h2 className="font-semibold">{t.claim.stepsTitle}</h2>
              <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-sm">
                {assessment.steps.map((s) => (
                  <li key={s}>{t.claim.steps[s as keyof typeof t.claim.steps] ?? s}</li>
                ))}
              </ol>
            </section>

            <section className={card}>
              <h2 className="font-semibold">{t.claim.docsTitle}</h2>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {assessment.documents.map((d) => (
                  <li key={d}>☐ {t.claim.docs[d as keyof typeof t.claim.docs] ?? d}</li>
                ))}
              </ul>
              <Link
                href={`/receipts/${encodeURIComponent(receiptId)}`}
                className="mt-3 inline-block text-sm font-medium text-tint hover:underline"
              >
                {t.claim.openReceipt}
              </Link>
            </section>

            {help && (
              <section className={card}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-semibold">{t.claim.letterTitle}</h2>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(letterText).then(() => {
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        });
                      }}
                      className="pressable rounded-full bg-fill px-3 py-1 text-sm hover:bg-fill-2"
                    >
                      {copied ? t.claim.copied : t.claim.copy}
                    </button>
                    <a
                      href={`data:text/plain;charset=utf-8,${encodeURIComponent(letterText)}`}
                      download={`${help.letter.subject.replace(/[^\p{L}\p{N} -]/gu, "").slice(0, 60)}.txt`}
                      className="pressable rounded-full bg-fill px-3 py-1 text-sm hover:bg-fill-2"
                    >
                      {t.claim.download}
                    </a>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-label-2">{t.claim.letterLang}</span>
                  <div className="inline-flex rounded-full bg-fill p-0.5">
                    {(["en", "hu"] as LetterLang[]).map((l) => (
                      <button
                        key={l}
                        onClick={() => l !== letterLang && requestLetter(l)}
                        aria-pressed={letterLang === l}
                        className={`rounded-full px-3 py-1 ${
                          letterLang === l
                            ? "bg-cell text-label shadow-[0_1px_3px_#0000001f]"
                            : "text-label hover:bg-fill-2"
                        }`}
                      >
                        {l === "en" ? "🇬🇧 English" : "🇭🇺 Magyar"}
                      </button>
                    ))}
                  </div>
                  {letterLang === "en" && (
                    <span className="text-xs text-label-2">{t.claim.letterLangHint}</span>
                  )}
                </div>
                <p className="mt-2 text-sm text-label-2">{t.claim.letterHint}</p>
                <textarea
                  value={letterText}
                  onChange={(e) => setLetterText(e.target.value)}
                  rows={16}
                  lang={letterLang}
                  aria-label={t.claim.letterTitle}
                  className="mt-3 w-full rounded-[14px] bg-fill outline-none p-3 font-mono text-xs leading-relaxed"
                />
                <p className="mt-2 text-xs text-label-2">
                  {loading
                    ? t.claim.writing
                    : help.source === "gemini"
                      ? t.claim.byGemini(help.model ?? "Gemini")
                      : help.reason === "no_key"
                        ? t.claim.byTemplateNoKey
                        : help.reason === "quota"
                          ? t.claim.byTemplateQuota
                          : help.reason === "error"
                            ? t.claim.byTemplateError
                            : t.claim.byTemplate}
                </p>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setSubmitted(false)}
                className="text-sm font-medium text-tint hover:underline"
              >
                ← {t.claim.again}
              </button>
              <p className="max-w-xl text-xs text-label-2">{t.claim.disclaimer}</p>
            </div>
          </>
        )
      )}
    </div>
  );
}
