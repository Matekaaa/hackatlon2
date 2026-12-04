import ThemePicker from "@/components/ThemePicker";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Settings</h1>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="font-semibold">Appearance</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          Choose light, dark, or follow your device.
        </p>
        <ThemePicker />
      </section>

      <section className="rounded-2xl border border-dashed border-stone-300 p-5 text-sm text-stone-500 dark:border-stone-700">
        More settings (preferred stores, reminders, connected email) are
        coming later.
      </section>
    </div>
  );
}
