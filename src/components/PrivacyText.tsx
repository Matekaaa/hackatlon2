"use client";

import { useT } from "./useT";

// What is stored, where, who else sees it, and how to export or delete it.
export default function PrivacyText() {
  const { t } = useT();
  const p = t.privacy;
  const parts = [
    [p.storedTitle, p.stored],
    [p.whereTitle, p.where],
    [p.thirdTitle, p.third],
    [p.controlTitle, p.control],
  ] as const;
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6">
      <header>
        <h1 className="text-large-title">{p.title}</h1>
        <p className="mt-2 text-subhead text-label-2">{p.note}</p>
      </header>
      {parts.map(([title, text]) => (
        <section key={title}>
          <h2 className="text-headline">{title}</h2>
          <p className="mt-1 text-body text-pretty text-label-2">{text}</p>
        </section>
      ))}
    </article>
  );
}
