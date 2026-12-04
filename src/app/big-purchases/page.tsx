import BigPurchases from "@/components/BigPurchases";

export default function BigPurchasesPage() {
  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="text-5xl">💎</div>
        <h1 className="mt-3 text-3xl font-bold">Big purchases</h1>
        <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-400">
          Your most expensive items from every category, with receipt and
          guarantee dates kept, ready for a warranty or insurance claim.
        </p>
      </section>
      <BigPurchases />
    </div>
  );
}
