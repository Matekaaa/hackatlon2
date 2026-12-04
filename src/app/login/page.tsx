"use client";

import { useT } from "@/components/useT";

export default function LoginPage() {
  const { t } = useT();
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 py-8">
      <h1 className="text-3xl font-bold">{t.login.title}</h1>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        {t.login.notBuilt}
      </p>
      <input
        disabled
        placeholder={t.login.email}
        className="rounded-lg border border-stone-300 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900"
      />
      <input
        disabled
        type="password"
        placeholder={t.login.password}
        className="rounded-lg border border-stone-300 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900"
      />
      <button
        disabled
        className="rounded-full bg-stone-300 px-4 py-2 font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-400"
      >
        {t.login.soon}
      </button>
    </div>
  );
}
