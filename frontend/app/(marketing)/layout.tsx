import Link from "next/link";

import { SmoothScroll } from "@/components/marketing/SmoothScroll";
import { WarmBackend } from "@/components/marketing/WarmBackend";
import { Footer } from "@/components/shared/Footer";
import { Logo } from "@/components/shared/Logo";

// Public shell: marketing nav + footer around the landing and transparency pages.
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-replay className="flex min-h-screen flex-col">
      <WarmBackend />
      <SmoothScroll />
      <header className="site-header sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur transition-colors duration-300">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-1.5 focus:text-sm focus:font-semibold focus:text-accent-foreground"
        >
          Skip to content
        </a>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Logo />
          <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/#model"
              className="hidden rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:block"
            >
              Model
            </Link>
            <Link
              href="/#security"
              className="hidden rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:block"
            >
              Security
            </Link>
            <Link
              href="/transparency"
              className="hidden whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:block"
            >
              How it works
            </Link>
            <Link
              href="/login"
              className="whitespace-nowrap rounded-md px-1.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:px-3"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="whitespace-nowrap rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover"
            >
              Open dashboard
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
