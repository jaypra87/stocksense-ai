import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { cn } from "@/lib/utils";

// A page section in two columns: what it is on the left, the content on the
// right. `id` is its anchor, for SectionNav.
export function SplitSection({
  id,
  title,
  note,
  aside,
  large = false,
  children,
}: {
  id: string;
  title: string;
  note: React.ReactNode;
  /** Controls that belong under the note, such as a horizon picker. */
  aside?: React.ReactNode;
  /** For long sections: a bigger title that stays in view beside them. */
  large?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-heading`}
      className={cn(
        // Right under a SectionNav, its rule is enough.
        "grid scroll-mt-28 gap-x-12 border-t border-border outline-none focus-visible:rounded-none lg:grid-cols-12 [nav+&]:border-t-0",
        large ? "gap-y-8 py-14 lg:py-20" : "gap-y-5 py-10",
      )}
    >
      <div className="lg:col-span-4">
        <Reveal group className={cn(large && "lg:sticky lg:top-36")}>
          <h2
            id={`${id}-heading`}
            className={
              large ? "text-2xl font-bold tracking-tight sm:text-3xl" : "text-lg font-semibold"
            }
          >
            <MaskLine>{title}</MaskLine>
          </h2>
          <p
            className={cn("reveal-item text-sm text-muted-foreground", large ? "mt-2" : "mt-1")}
            style={{ "--i": 2 } as React.CSSProperties}
          >
            {note}
          </p>
          {aside && (
            <div
              className="reveal-item mt-5 flex flex-wrap items-center gap-3"
              style={{ "--i": 4 } as React.CSSProperties}
            >
              {aside}
            </div>
          )}
        </Reveal>
      </div>
      <Reveal delay={100} className="min-w-0 lg:col-span-8">
        {children}
      </Reveal>
    </section>
  );
}
