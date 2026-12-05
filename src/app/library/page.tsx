import { Suspense } from "react";
import LibrarySearch from "@/components/LibrarySearch";
import T from "@/components/T";

export default function LibraryPage() {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="text-large-title">
          <T k="library.title" />
        </h1>
        <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">
          <T k="library.intro" />
        </p>
      </section>
      <Suspense>
        <LibrarySearch />
      </Suspense>
    </div>
  );
}
