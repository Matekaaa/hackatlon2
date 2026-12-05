import WarrantyNav from "@/components/WarrantyNav";
import T from "@/components/T";

export default function WarrantiesPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-large-title text-balance">
          <T k="nav.warranties" />
        </h1>
        <p className="max-w-2xl text-body text-pretty text-label-2">
          <T k="nav.warrantiesIntro" />
        </p>
      </header>
      <WarrantyNav />
    </div>
  );
}
