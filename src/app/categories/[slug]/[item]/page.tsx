import { Suspense } from "react";
import ItemPage from "@/components/ItemPage";

// Item ids are only known at runtime; the placeholder lets the build
// prerender the page shell once.
export function generateStaticParams() {
  return [{ slug: "groceries", item: "_" }];
}

export default async function Page({
  params,
}: PageProps<"/categories/[slug]/[item]">) {
  const { slug, item } = await params;
  return (
    <Suspense>
      <ItemPage key={item} slug={slug} param={item} />
    </Suspense>
  );
}
