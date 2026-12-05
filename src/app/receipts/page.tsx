import { Suspense } from "react";
import ReceiptLedger from "@/components/ReceiptLedger";
import T from "@/components/T";

export default function ReceiptsPage() {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="text-large-title">
          <T k="ledger.title" />
        </h1>
      </section>
      <Suspense>
        <ReceiptLedger />
      </Suspense>
    </div>
  );
}
