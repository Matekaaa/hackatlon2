"use client";

import type { Lang } from "@/lib/i18n";
import { setLang } from "@/lib/store";
import { useT } from "./useT";

// Each language is named in itself, so it can be found from either one.
const options: { value: Lang; label: string }[] = [
  { value: "en", label: "🇬🇧 English" },
  { value: "hu", label: "🇭🇺 Magyar" },
];

export default function LanguagePicker() {
  const { t, lang } = useT();
  return (
    <div
      role="group"
      aria-label={t.settings.language}
      className="mt-3 inline-flex rounded-full bg-fill p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => setLang(o.value)}
          aria-pressed={lang === o.value}
          lang={o.value}
          className={`rounded-full px-4 py-1.5 text-sm transition ${
            lang === o.value
              ? "bg-cell text-label shadow-[0_1px_3px_#0000001f]"
              : "text-label hover:bg-fill-2"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
