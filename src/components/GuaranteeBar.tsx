// How much of the guarantee has passed, from the purchase date to its end.
// Hidden on small screens, where the end date alone is shown.

const DAY = 86_400_000;

export default function GuaranteeBar({
  from,
  to,
  today,
}: {
  from: string; // purchase date, YYYY-MM-DD
  to: string; // guarantee end, YYYY-MM-DD
  today: string; // YYYY-MM-DD
}) {
  const start = Date.parse(from);
  const end = Date.parse(to);
  const now = Date.parse(today);
  if ([start, end, now].some(Number.isNaN) || end <= start) return null;
  const share = Math.min(1, Math.max(0, (now - start) / (end - start)));
  const daysLeft = Math.ceil((end - now) / DAY);
  const left =
    daysLeft <= 0
      ? "expired"
      : daysLeft < 60
        ? `${daysLeft} days left`
        : `${Math.round(daysLeft / 30.44)} months left`;
  const color =
    share >= 1 ? "bg-red-500" : share >= 0.75 ? "bg-amber-500" : "bg-emerald-500";

  return (
    <div className="mt-1 hidden items-center gap-2 text-xs text-stone-500 sm:flex">
      <span className="tabular-nums">{from}</span>
      <div
        role="progressbar"
        aria-label="Guarantee time used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
        title={`${Math.round(share * 100)}% of the guarantee used, ${left}`}
        className="h-1.5 w-48 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
      >
        <div className={`h-full ${color}`} style={{ width: `${share * 100}%` }} />
      </div>
      <span className="tabular-nums">{to}</span>
      <span>· {left}</span>
    </div>
  );
}
