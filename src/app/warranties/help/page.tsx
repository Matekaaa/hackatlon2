import type { Metadata } from "next";
import { Suspense } from "react";
import ClaimAssistant from "@/components/ClaimAssistant";
import T from "@/components/T";

export const metadata: Metadata = { title: "Get help with a claim, return or repair" };

// /warranties/help: the claim assistant. ?r=<receiptId>&i=<line index> opens
// it for one item; without them it asks which item (?c=<category> narrows it).
// The fallback is the picker's own heading, so the page has its title and
// intro in the first HTML while the query string is read.
export default function WarrantyHelpPage() {
  return (
    <Suspense
      fallback={
        <section>
          <h1 className="text-large-title">
            <T k="claim.helpTitle" />
          </h1>
          <p className="mt-2 max-w-2xl text-label-2 dark:text-label-3">
            <T k="claim.helpIntro" />
          </p>
        </section>
      }
    >
      <ClaimAssistant />
    </Suspense>
  );
}
