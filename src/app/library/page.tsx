import { Suspense } from "react";
import LibrarySearch from "@/components/LibrarySearch";
import T from "@/components/T";

export default function LibraryPage() {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="text-5xl">🔍</div>
        <h1 className="mt-3 text-3xl font-bold">
          <T k="library.title" />
        </h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
          <T k="library.intro" />
        </p>
      </section>
      <Suspense>
        <LibrarySearch />
      </Suspense>
    </div>
  );
}
