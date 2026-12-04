"use client";

import { useEffect } from "react";
import { useLang } from "@/lib/store";

// Keeps <html lang> in step with the chosen language (screen readers, spelling).
export default function HtmlLang() {
  const lang = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
