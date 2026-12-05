import CollectibleSetting from "@/components/CollectibleSetting";
import CurrencySettings from "@/components/CurrencySettings";
import AccountSettings from "@/components/AccountSettings";
import DataSettings from "@/components/DataSettings";
import LanguagePicker from "@/components/LanguagePicker";
import T from "@/components/T";
import PriceDropNotify from "@/components/PriceDropNotify";
import ThemePicker from "@/components/ThemePicker";
import ThresholdSetting from "@/components/ThresholdSetting";
import WarrantyAlertSetting from "@/components/WarrantyAlertSetting";

const card =
  "rounded-[18px] bg-cell shadow-card p-5";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-large-title">
        <T k="settings.title" />
      </h1>

      {/* Most used first: how the app looks and reads, then the money
          settings, then the auto-star amount (the feature people care
          most about) and the alerts; niche and data settings last. */}
      <section className={card}>
        <h2 className="font-semibold">
          <T k="settings.appearanceTitle" />
        </h2>
        <p className="mt-1 text-sm text-label-2 dark:text-label-3">
          <T k="settings.appearanceText" />
        </p>
        <div className="flex flex-col items-start">
          <ThemePicker />
          <LanguagePicker />
        </div>
      </section>

      <section className={card}>
        <h2 className="font-semibold">
          <T k="settings.currencyTitle" />
        </h2>
        <p className="mt-1 text-sm text-label-2 dark:text-label-3">
          <T k="settings.currencyText" />
        </p>
        <CurrencySettings />
      </section>

      <section className={card}>
        <h2 className="font-semibold">
          <T k="settings.autoTitle" />
        </h2>
        <p className="mt-1 text-sm text-label-2 dark:text-label-3">
          <T k="settings.autoText" />
        </p>
        <ThresholdSetting />
      </section>

      <section className={card}>
        <h2 className="font-semibold">
          <T k="settings.alertTitle" />
        </h2>
        <p className="mt-1 text-sm text-label-2 dark:text-label-3">
          <T k="settings.alertText" />
        </p>
        <WarrantyAlertSetting />
      </section>

      <section className={card}>
        <h2 className="font-semibold">
          <T k="priceDrops.settingsTitle" />
        </h2>
        <p className="mt-1 text-sm text-label-2 dark:text-label-3">
          <T k="priceDrops.settingsText" />
        </p>
        <PriceDropNotify />
      </section>

      <section className={card}>
        <h2 className="font-semibold">
          <T k="settings.receiptAutoTitle" />
        </h2>
        <p className="mt-1 text-sm text-label-2 dark:text-label-3">
          <T k="settings.receiptAutoText" />
        </p>
        <ThresholdSetting kind="receipts" />
      </section>

      <section className={card}>
        <h2 className="font-semibold">
          <T k="settings.collectTitle" />
        </h2>
        <p className="mt-1 text-sm text-label-2 dark:text-label-3">
          <T k="settings.collectText" />
        </p>
        <CollectibleSetting />
      </section>

      <section className={card}>
        <h2 className="font-semibold">
          <T k="settings.dataTitle" />
        </h2>
        <DataSettings />
      </section>

      <section className={card} id="account">
        <h2 className="font-semibold">
          <T k="account.title" />
        </h2>
        <AccountSettings />
      </section>
    </div>
  );
}
