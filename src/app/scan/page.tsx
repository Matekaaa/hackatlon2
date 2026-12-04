export default function ScanPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Scan a receipt</h1>
      <p className="max-w-2xl text-stone-600">
        Take a photo of a paper receipt or upload a PDF invoice. Reading the
        receipt with Gemini is the next step to build; this page is a
        placeholder for now.
      </p>
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-10 text-center hover:border-emerald-500">
        <span className="text-4xl">📷</span>
        <span className="font-medium">Choose a photo or PDF</span>
        <input
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          className="sr-only"
        />
      </label>
    </div>
  );
}
