import { id } from "@/content/id";
import { cn } from "@/lib/utils";

type Props = { sold: number; quota: number | null; className?: string; /** Replaces the default "Terjual 42 dari 200" text. */ label?: string };

/** "Sold 42 of 200" with a thin bar. Hidden without a quota. Warning color above 85 percent. */
export function QuotaBar({ sold, quota, className, label: custom }: Props) {
  if (quota === null) return null;
  if (sold >= quota) {
    return <p className={cn("text-sm font-medium text-destructive", className)}>{id.ui.soldOut}</p>;
  }
  const pct = quota === 0 ? 0 : Math.min(100, (sold / quota) * 100);
  const warn = pct > 85;
  const label = custom ?? id.ui.sold(sold, quota);
  return (
    <div className={cn("space-y-1", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className={cn("h-full rounded-full", warn ? "bg-warning" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
      <p className={cn("text-xs tabular-nums", warn ? "font-medium text-warning" : "text-muted-foreground")}>
        {label}
        {warn && ` · ${id.ui.almostGone}`}
      </p>
    </div>
  );
}
