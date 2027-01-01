"use client";

import {
  Bell,
  Bot,
  Briefcase,
  GitCompare,
  LogOut,
  Menu,
  Settings,
  Star,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Logo } from "@/components/shared/Logo";
import { SearchBar } from "@/components/shared/SearchBar";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Backdrop } from "@/components/ui/Backdrop";
import { IconSwap } from "@/components/ui/IconSwap";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/portfolio", label: "Portfolio", Icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", Icon: Star },
  { href: "/compare", label: "Compare", Icon: GitCompare },
  { href: "/alerts", label: "Alerts", Icon: Bell },
  { href: "/stock-man", label: "Stock-man", Icon: Bot },
  { href: "/settings", label: "Settings", Icon: Settings },
];

export function Header() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu on navigation.
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-1.5 focus:text-sm focus:font-semibold focus:text-accent-foreground"
      >
        Skip to content
      </a>

      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        {/* The logo is the way back to the landing page from inside the app. */}
        <Logo className="[&>span:last-child]:hidden sm:[&>span:last-child]:inline" />

        <div className="flex flex-1 justify-center">
          <SearchBar stage />
        </div>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {/* Four labelled items only fit beside the search box from xl up; below that
              the icons stand alone. */}
          {NAV.slice(0, 4).map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              title={label}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
                pathname === href
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden />
              <span className="hidden xl:inline">{label}</span>
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-1.5 md:flex">
          <Link
            href="/settings"
            aria-label="Settings"
            aria-current={pathname === "/settings" ? "page" : undefined}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Settings className="h-4 w-4" aria-hidden />
          </Link>
          <ThemeToggle />
          {user?.is_guest && (
            <Link
              href="/signup"
              className="flex h-9 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <UserPlus className="h-4 w-4" aria-hidden /> Save account
            </Link>
          )}
          {user && !user.is_guest && (
            <button
              onClick={() => void logout()}
              aria-label={`Sign out (${user.email})`}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        {/* Mobile: hamburger reveals full nav below. */}
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
        >
          <IconSwap
            active={menuOpen}
            off={<Menu className="h-4 w-4" />}
            on={<X className="h-4 w-4" />}
          />
        </button>
      </div>

      <Backdrop show={menuOpen} onClick={() => setMenuOpen(false)} className="md:hidden" />
      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Primary"
          className="mask-drop border-t border-border px-4 py-3 md:hidden"
        >
          <ul className="space-y-1">
            {NAV.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={pathname === href ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    pathname === href
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden /> {label}
                </Link>
              </li>
            ))}
            <li className="flex items-center justify-between gap-2 px-3 pt-2">
              <ThemeToggle />
              {user?.is_guest && (
                <Link
                  href="/signup"
                  className="flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground"
                >
                  <UserPlus className="h-4 w-4" aria-hidden /> Save account
                </Link>
              )}
              {user && !user.is_guest && (
                <button
                  onClick={() => void logout()}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <LogOut className="h-4 w-4" aria-hidden /> Sign out
                </button>
              )}
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
