import { Suspense } from "react";
import RecallsView from "@/components/RecallsView";

// Product recalls: the user's products checked against EU Safety Gate alerts.
export default function RecallsPage() {
  return (
    <Suspense>
      <RecallsView />
    </Suspense>
  );
}
