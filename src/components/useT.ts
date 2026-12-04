"use client";

import { dict } from "@/lib/i18n";
import { useLang } from "@/lib/store";

// The current language and its texts, e.g. `const { t, lang } = useT();`
export function useT() {
  const lang = useLang();
  return { t: dict[lang], lang };
}
