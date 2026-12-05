import type { ReactNode } from "react";

// A collapsible group of settings (native <details>, open by default).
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
      className="group flex flex-col gap-6"
      data-testid="settings-group"
    >
      <summary className="mb-6 flex cursor-pointer list-none items-center justify-between rounded-[18px] bg-cell p-5 text-lg font-semibold shadow-card [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden
          className="text-label-2 transition group-open:rotate-180"
        >
          ⌄
        </span>
      </summary>
      {children}
    </details>
  );
}
