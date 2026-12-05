import { Suspense } from "react";
import ClaimAssistant from "@/components/ClaimAssistant";

// /warranties/help: the claim assistant. ?r=<receiptId>&i=<line index> opens
// it for one item; without them it asks which item (?c=<category> narrows it).
export default function WarrantyHelpPage() {
  return (
    <Suspense>
      <ClaimAssistant />
    </Suspense>
  );
}
