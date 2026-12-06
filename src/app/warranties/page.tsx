import WarrantyNav from "@/components/WarrantyNav";
import T from "@/components/T";

export default function WarrantiesPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-large-title text-balance">
          <T k="nav.warranties" />
        </h1>
      </header>
      <WarrantyNav />
    </div>
  );
}
