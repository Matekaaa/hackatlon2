"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, THEME_KEY, type Theme } from "@/lib/theme";
import { useT } from "./useT";

const options: { value: Theme; key: "light" | "dark" | "system" }[] = [
  { value: "light", key: "light" },
  { value: "dark", key: "dark" },
  { value: "system", key: "system" },
];

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const getTheme = () =>
  (localStorage.getItem(THEME_KEY) as Theme | null) ?? "system";

export default function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "system");
  const { t } = useT();

  return (
    <div className="mt-4 inline-flex rounded-full border border-stone-200 p-1 dark:border-stone-700">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => {
            applyTheme(o.value);
            listeners.forEach((l) => l());
          }}
          className={`rounded-full px-4 py-1.5 text-sm transition ${
            theme === o.value
              ? "bg-emerald-600 text-white"
              : "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          }`}
        >
          {t.settings[o.key]}
        </button>
      ))}
    </div>
  );
}
