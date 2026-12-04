import CurrencySettings from "@/components/CurrencySettings";
import DataSettings from "@/components/DataSettings";
import ThemePicker from "@/components/ThemePicker";
import ThresholdSetting from "@/components/ThresholdSetting";

const card =
  "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Settings</h1>

      <section className={card}>
        <h2 className="font-semibold">💎 Big purchases</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          Any item from this amount upwards shows up in Big purchases,
          whatever its category.
        </p>
        <ThresholdSetting />
      </section>

      <section className={card}>
        <h2 className="font-semibold">💱 Currency</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          Amounts across the app are shown in this currency, converted with
          live exchange rates.
        </p>
        <CurrencySettings />
      </section>

      <section className={card}>
        <h2 className="font-semibold">🌓 Appearance</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          Choose light, dark, or follow your device.
        </p>
        <ThemePicker />
      </section>

      <section className={card}>
        <h2 className="font-semibold">🗂️ Your data</h2>
        <DataSettings />
      </section>
    </div>
  );
}
