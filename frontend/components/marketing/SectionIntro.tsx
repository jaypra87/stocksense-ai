import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";
import { cn } from "@/lib/utils";

type SectionIntroProps = {
  id: string;
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
  className?: string;
};

// Eyebrow, heading and optional lead for a landing section.
export function SectionIntro({ id, eyebrow, title, children, className }: SectionIntroProps) {
  const words = title.split(" ").length;
  return (
    <Reveal group className={cn("max-w-2xl", className)}>
      <p className="reveal-item text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {eyebrow}
      </p>
      <h2 id={id} className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
        <Words text={title} start={1} />
      </h2>
      {children && (
        <p
          className="reveal-item mt-3 text-muted-foreground"
          style={{ "--i": words } as React.CSSProperties}
        >
          {children}
        </p>
      )}
    </Reveal>
  );
}
