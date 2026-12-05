import CollectibleSetting from "@/components/CollectibleSetting";
import CurrencySettings from "@/components/CurrencySettings";
import AccountSettings from "@/components/AccountSettings";
import DataSettings from "@/components/DataSettings";
import LanguagePicker from "@/components/LanguagePicker";
import SettingsGroup from "@/components/SettingsGroup";
import T from "@/components/T";
import PriceDropNotify from "@/components/PriceDropNotify";
import ThemePicker from "@/components/ThemePicker";
import ThresholdSetting from "@/components/ThresholdSetting";
import RecallMarkSetting from "@/components/RecallMarkSetting";
import WarrantyAlertSetting from "@/components/WarrantyAlertSetting";

const card = "rounded-[18px] bg-cell shadow-card p-5";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-large-title">
        <T k="settings.title" />
      </h1>

      {/* Most used first: how the app looks and reads, then the money
          settings, then auto-starring (items and receipts together) and the
          alerts; niche, data and account settings last. */}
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

      <SettingsGroup title={<T k="settings.advancedTitle" />}>
        {/* One card for both auto-star amounts (items, whole receipts), each
          half its own section. */}
        <div className={card}>
          <section>
            <h2 className="font-semibold">
              <T k="settings.autoTitle" />
            </h2>
            <p className="mt-1 text-sm text-label-2 dark:text-label-3">
              <T k="settings.autoText" />
            </p>
            <ThresholdSetting />
          </section>
          <section className="mt-5 border-t border-sep/70 pt-5">
            <h3 className="font-semibold">
              <T k="settings.receiptAutoTitle" />
            </h3>
            <p className="mt-1 text-sm text-label-2 dark:text-label-3">
              <T k="settings.receiptAutoText" />
            </p>
            <ThresholdSetting kind="receipts" />
          </section>
        </div>

        <section className={card}>
          <h2 className="font-semibold">
            <T k="settings.alertTitle" />
          </h2>
          <p className="mt-1 text-sm text-label-2 dark:text-label-3">
            <T k="settings.alertText" />
          </p>
          <WarrantyAlertSetting />
          <p className="mt-4 text-sm text-label-2 dark:text-label-3">
            <T k="recalls.markText" />
          </p>
          <RecallMarkSetting />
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
            <T k="settings.collectTitle" />
          </h2>
          <p className="mt-1 text-sm text-label-2 dark:text-label-3">
            <T k="settings.collectText" />
          </p>
          <CollectibleSetting />
        </section>
      </SettingsGroup>

      <SettingsGroup title={<T k="settings.dataTitle" />}>
        <section className={card}>
          <DataSettings />
        </section>
      </SettingsGroup>

      <SettingsGroup id="account" title={<T k="account.title" />}>
        <section className={card}>
          <AccountSettings />
        </section>
      </SettingsGroup>
    </div>
  );
}
