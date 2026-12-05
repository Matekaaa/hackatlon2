import { Suspense } from "react";
import ClaimAssistant from "@/components/ClaimAssistant";

// /claim?r=<receiptId>&i=<line index>: the claim assistant for one item.
export default function ClaimPage() {
  return (
    <Suspense>
      <ClaimAssistant />
    </Suspense>
  );
}
