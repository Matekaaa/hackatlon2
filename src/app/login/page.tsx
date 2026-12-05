"use client";

import { useT } from "@/components/useT";

export default function LoginPage() {
  const { t } = useT();
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 py-8">
      <h1 className="text-large-title">{t.login.title}</h1>
      <p className="text-sm text-label-2 dark:text-label-3">
        {t.login.notBuilt}
      </p>
      <input
        disabled
        placeholder={t.login.email}
        className="rounded-[10px] bg-fill outline-none focus:ring-2 focus:ring-tint/40 px-3 py-2"
      />
      <input
        disabled
        type="password"
        placeholder={t.login.password}
        className="rounded-[10px] bg-fill outline-none focus:ring-2 focus:ring-tint/40 px-3 py-2"
      />
      <button
        disabled
        className="rounded-full bg-fill px-4 py-2 font-medium text-label-3"
      >
        {t.login.soon}
      </button>
    </div>
  );
}
