import { LineArt } from "@/components/shared/LineArt";
import { Logo } from "@/components/shared/Logo";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";

// A whole page for when there is no page: a headline, a way out, and a chart
// that has lost its way too.
export function StatusPage({
  title,
  headline,
  line,
  children,
  actions,
}: {
  title: string;
  headline: string;
  /** The drawing, for LineArt. */
  line: string;
  children: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col overflow-hidden">
      <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6">
        <Logo />
      </div>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 pb-16 sm:px-6">
        <Reveal group>
          <h1 className="text-lg font-medium text-muted-foreground">
            <Words text={title} />
          </h1>
          <p className="mt-1 text-5xl font-bold tracking-tight sm:text-8xl">
            <MaskLine i={2}>{headline}</MaskLine>
          </p>
          <p
            className="reveal-item mt-4 max-w-md text-muted-foreground"
            style={{ "--i": 5 } as React.CSSProperties}
          >
            {children}
          </p>
          <div
            className="reveal-item mt-7 flex flex-wrap gap-3"
            style={{ "--i": 7 } as React.CSSProperties}
          >
            {actions}
          </div>
          <LineArt d={line} className="mt-14 h-40 w-full sm:h-56" />
        </Reveal>
      </main>
    </div>
  );
}

export const statusAction = {
  primary:
    "inline-flex h-11 items-center rounded-xl bg-accent px-5 font-semibold text-accent-foreground transition-[background-color,transform] hover:bg-accent-hover active:scale-[0.98]",
  secondary:
    "inline-flex h-11 items-center rounded-xl border border-border px-5 font-semibold transition-[background-color,transform] hover:bg-muted active:scale-[0.98]",
};
