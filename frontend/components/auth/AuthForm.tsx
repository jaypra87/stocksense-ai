"use client";

import { ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Turnstile, turnstileEnabled } from "@/components/auth/Turnstile";
import { LineArt } from "@/components/shared/LineArt";
import { Logo } from "@/components/shared/Logo";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";
import { Button } from "@/components/ui/Button";
import { IconSwap } from "@/components/ui/IconSwap";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { ApiError } from "@/lib/api/client";
import { pulse } from "@/lib/motion";
import { cn } from "@/lib/utils";

const BRAND_POINTS = [
  "Forecasts with confidence scores and expected ranges",
  "Transparent risk breakdowns with every factor shown",
  "Walk-forward backtests against naive baselines",
];

const MIN_PASSWORD = 8;
const FIELD_CLASSES = "h-12 rounded-xl px-4 text-base";
const SUBMIT_CLASSES = "h-12 w-full rounded-xl text-base";

/**
 * Optional account screens. Nobody is sent here: the app works as a guest from
 * the first visit. "Save your account" attaches an email and password to the
 * current guest so its watchlist and alerts follow the user to other devices;
 * "Sign in" returns to an existing account and brings the guest's data along.
 */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { user, login, signup } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const submit = useRef<HTMLButtonElement>(null);
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isLogin = mode === "login";
  const isGuest = user?.is_guest ?? true;
  const hasAccount = user !== null && !user.is_guest;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSlow(false);
    setBusy(true);
    pulse(submit.current);
    slowTimer.current = setTimeout(() => setSlow(true), 4000);
    try {
      await (isLogin ? login(email, password, token) : signup(email, password, token));
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      // A Turnstile token is single-use; a fresh widget gets a fresh one.
      setToken(null);
      setWidgetKey((k) => k + 1);
    } finally {
      if (slowTimer.current) clearTimeout(slowTimer.current);
      setSlow(false);
      setBusy(false);
    }
  }

  const title = isLogin ? "Sign in" : "Save your account";
  const headline = isLogin ? "Welcome back" : hasAccount ? "All set" : "Keep your work";
  const blurb = isLogin
    ? isGuest
      ? "Anything you've saved as a guest comes with you."
      : "Sign in to a different account."
    : hasAccount
      ? `You already have an account, and you're signed in as ${user?.email}.`
      : "Your portfolio, watchlist and alerts on every device. Your guest data stays with you.";
  const longEnough = password.length >= MIN_PASSWORD;

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel (desktop only) */}
      <div className="relative hidden flex-col overflow-hidden border-r border-border bg-card p-10 lg:flex">
        <Logo />
        <Reveal group className="flex flex-1 flex-col pt-[14vh]">
          <p className="text-5xl font-bold leading-[1.05] tracking-tight xl:text-6xl">
            <MaskLine>Market analytics</MaskLine>
            <MaskLine i={2}>that show</MaskLine>
            <MaskLine i={4}>their work</MaskLine>
          </p>
          <ul className="mt-8 space-y-3">
            {BRAND_POINTS.map((point, i) => (
              <li
                key={point}
                className="reveal-item flex items-center gap-3 text-muted-foreground"
                style={{ "--i": 7 + i * 2 } as React.CSSProperties}
              >
                <Check className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
          <LineArt
            d="M0 150 L40 138 L78 146 L120 112 L160 124 L205 92 L248 104 L292 74 L330 86 L372 66"
            fan="M372 66 L600 4 L600 112 Z"
            className="-mx-10 mt-auto h-48 w-[calc(100%+5rem)]"
          />
        </Reveal>
        <p className="pt-6 text-xs text-muted-foreground">
          Educational project, not financial advice.
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <Reveal group className="m-auto w-full max-w-md py-10">
          <h1 className="text-lg font-medium text-muted-foreground">
            <Words text={title} />
          </h1>
          <p className="mt-1 text-4xl font-bold tracking-tight sm:text-6xl">
            <MaskLine key={headline} i={2}>
              {headline}
            </MaskLine>
          </p>
          <p
            className="reveal-item mt-3 text-muted-foreground"
            style={{ "--i": 4 } as React.CSSProperties}
          >
            {blurb}
          </p>

          <div className="reveal-item mt-9" style={{ "--i": 6 } as React.CSSProperties}>
            {!isLogin && hasAccount ? (
              <Button onClick={() => router.push("/dashboard")} className={SUBMIT_CLASSES}>
                Back to the dashboard
              </Button>
            ) : (
              <form onSubmit={onSubmit} className="space-y-5">
                <Input
                  type="email"
                  label="Email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={FIELD_CLASSES}
                />
                <div>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      label="Password"
                      autoComplete={isLogin ? "current-password" : "new-password"}
                      aria-describedby={isLogin ? undefined : "password-rule"}
                      required
                      minLength={MIN_PASSWORD}
                      maxLength={72}
                      placeholder={isLogin ? "Your password" : "Choose a password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={cn(FIELD_CLASSES, "pr-12")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <IconSwap
                        active={showPassword}
                        off={<Eye className="h-4 w-4" />}
                        on={<EyeOff className="h-4 w-4" />}
                      />
                    </button>
                  </div>
                  {!isLogin && (
                    <p
                      id="password-rule"
                      className={cn(
                        "mt-2 flex items-center gap-2 text-sm transition-colors duration-300",
                        longEnough ? "text-bullish" : "text-muted-foreground",
                      )}
                    >
                      <IconSwap
                        active={longEnough}
                        off={<span className="h-3.5 w-3.5 rounded-full border border-current" />}
                        on={<Check className="h-3.5 w-3.5" />}
                      />
                      At least {MIN_PASSWORD} characters
                    </p>
                  )}
                </div>

                {turnstileEnabled && (
                  <Turnstile
                    key={widgetKey}
                    action={isLogin ? "login" : "signup"}
                    onToken={setToken}
                  />
                )}

                {error && (
                  <p role="alert" className="mask-drop text-sm text-bearish">
                    {error}
                  </p>
                )}

                <Button
                  ref={submit}
                  type="submit"
                  className={SUBMIT_CLASSES}
                  disabled={busy || (turnstileEnabled && !token)}
                >
                  {isLogin ? "Sign in" : "Save account"}
                  <IconSwap
                    active={busy}
                    off={<ArrowRight className="h-4 w-4" />}
                    on={<Spinner className="h-4 w-4" />}
                  />
                </Button>
                {busy && slow && (
                  <p role="status" className="mask-drop text-sm text-muted-foreground">
                    Still working. The server may be waking up.
                  </p>
                )}
              </form>
            )}
          </div>

          <div
            className="reveal-item mt-8 flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-border pt-5 text-sm"
            style={{ "--i": 8 } as React.CSSProperties}
          >
            <Link
              href={isLogin ? "/signup" : "/login"}
              className="font-semibold text-accent underline-offset-4 hover:underline"
            >
              {isLogin ? "No account yet? Save one" : "Have an account? Sign in"}
            </Link>
            <Link
              href="/dashboard"
              className="font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Continue as guest
            </Link>
          </div>
        </Reveal>
      </div>
    </main>
  );
}
