import { cn } from "@/lib/utils";

// Entrance for a whole page. Rendered from template.tsx files, which Next
// remounts on every navigation, so it plays on each route change.
export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("page-enter", className)}>{children}</div>;
}
