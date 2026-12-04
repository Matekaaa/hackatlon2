import { Suspense } from "react";
import Scanner from "@/components/Scanner";
import T from "@/components/T";

export default function ScanPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">
        <T k="scan.title" />
      </h1>
      <p className="max-w-2xl text-stone-600 dark:text-stone-400">
        <T k="scan.intro" />
      </p>
      <Suspense>
        <Scanner />
      </Suspense>
    </div>
  );
}
