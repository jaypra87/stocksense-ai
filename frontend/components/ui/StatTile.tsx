import { cn } from "@/lib/utils";

// Label, value and a note under a thin rule, for grids of figures.
export function StatTile({
  label,
  value,
  sub,
  badge,
  valueClassName,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  badge?: React.ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="border-t border-border pt-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 flex flex-wrap items-center gap-x-2 text-xl font-bold tabular-nums tracking-tight",
          valueClassName,
        )}
      >
        {value}
        {badge}
      </p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
