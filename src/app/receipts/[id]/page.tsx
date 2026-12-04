import { Suspense } from "react";
import ReceiptView from "@/components/ReceiptView";

// Receipt ids are only known at runtime; the placeholder lets the build
// prerender the page shell once.
export function generateStaticParams() {
  return [{ id: "_" }];
}

export default async function ReceiptPage({
  params,
}: PageProps<"/receipts/[id]">) {
  const { id } = await params;
  return (
    <Suspense>
      <ReceiptView id={id} />
    </Suspense>
  );
}
