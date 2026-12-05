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
import ItemViewSetting from "@/components/ItemViewSetting";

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
        <div>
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

        <section>
          <h2 className="font-semibold">
            <T k="settings.alertTitle" />
          </h2>
          <WarrantyAlertSetting />
          <p className="mt-1 text-sm text-label-2 dark:text-label-3">
            <T k="settings.alertText" />
          </p>
          <div className="mt-4">
            <RecallMarkSetting />
          </div>
          <p className="mt-1 text-sm text-label-2 dark:text-label-3">
            <T k="recalls.markText" />
          </p>
        </section>

        <section>
          <h2 className="font-semibold">
            <T k="priceDrops.settingsTitle" />
          </h2>
          <p className="mt-1 text-sm text-label-2 dark:text-label-3">
            <T k="priceDrops.settingsText" />
          </p>
          <PriceDropNotify />
        </section>

        <section>
          <h2 className="font-semibold">
            <T k="item.viewTitle" />
          </h2>
          <ItemViewSetting />
        </section>

        <section>
          <h2 className="font-semibold">
            <T k="settings.collectTitle" />
          </h2>
          <p className="mt-1 text-sm text-label-2 dark:text-label-3">
            <T k="settings.collectText" />
          </p>
          <CollectibleSetting />
        </section>
      </SettingsGroup>

      <SettingsGroup id="account" title={<T k="settings.dataAccountTitle" />}>
        <section>
          <h2 className="text-xl font-semibold">
            <T k="settings.dataTitle" />
          </h2>
          <DataSettings />
        </section>
        <section>
          <h2 className="text-xl font-semibold">
            <T k="account.title" />
          </h2>
          <AccountSettings />
        </section>
      </SettingsGroup>
    </div>
  );
}
