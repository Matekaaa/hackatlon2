import { Suspense } from "react";
import ReceiptLedger from "@/components/ReceiptLedger";
import T from "@/components/T";

export default function ReceiptsPage() {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="text-5xl">🧾</div>
        <h1 className="mt-3 text-3xl font-bold">
          <T k="ledger.title" />
        </h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
          <T k="ledger.intro" />
        </p>
      </section>
      <Suspense>
        <ReceiptLedger />
      </Suspense>
    </div>
  );
}
