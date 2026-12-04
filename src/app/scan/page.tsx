import { Suspense } from "react";
import Scanner from "@/components/Scanner";

export default function ScanPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Scan a receipt</h1>
      <p className="max-w-2xl text-stone-600 dark:text-stone-400">
        Take a photo of a paper receipt or upload a PDF invoice. Gemini reads
        every line, and each item is sorted into a category.
      </p>
      <Suspense>
        <Scanner />
      </Suspense>
    </div>
  );
}
