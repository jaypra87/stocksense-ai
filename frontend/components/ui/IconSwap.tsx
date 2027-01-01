import { cn } from "@/lib/utils";

// Two icons in one spot: the old one shrinks into a blur while the new one
// comes out of it. Both stay mounted, so the change can run in either
// direction and be interrupted halfway.
export function IconSwap({
  active,
  off,
  on,
  className,
}: {
  active: boolean;
  off: React.ReactNode;
  on: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("icon-swap", className)} aria-hidden>
      <span data-shown={!active || undefined}>{off}</span>
      <span data-shown={active || undefined}>{on}</span>
    </span>
  );
}
