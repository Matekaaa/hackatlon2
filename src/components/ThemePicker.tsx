"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, THEME_KEY, type Theme } from "@/lib/theme";

const options: { value: Theme; label: string }[] = [
  { value: "light", label: "☀️ Light" },
  { value: "dark", label: "🌙 Dark" },
  { value: "system", label: "💻 System" },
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
          {o.label}
        </button>
      ))}
    </div>
  );
}
