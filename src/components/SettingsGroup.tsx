import type { ReactNode } from "react";

// One collapsible block of settings: a single rounded card (native <details>,
// open by default) whose sections are told apart by thin dividers.
export default function SettingsGroup({
  title,
  id,
  children,
}: {
  title: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <details
      open
      id={id}
      className="group rounded-[18px] bg-cell p-5 shadow-card"
      data-testid="settings-group"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between text-2xl leading-tight font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden
          className="text-label-2 transition group-open:rotate-180"
        >
          ⌄
        </span>
      </summary>
      <div className="mt-5 flex flex-col gap-5 [&>*+*]:border-t [&>*+*]:border-sep/70 [&>*+*]:pt-5">
        {children}
      </div>
    </details>
  );
}
