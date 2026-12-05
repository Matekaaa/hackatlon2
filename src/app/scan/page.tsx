import { Suspense } from "react";
import Scanner from "@/components/Scanner";
import T from "@/components/T";

export default function ScanPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2 px-1">
        <h1 className="text-large-title text-balance">
          <T k="scan.title" />
        </h1>
        <p className="text-subhead text-pretty text-label-2">
          <T k="scan.intro" />
        </p>
      </header>
      <Suspense>
        <Scanner />
      </Suspense>
    </div>
  );
}
