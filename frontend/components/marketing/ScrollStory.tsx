"use client";

import { Search } from "lucide-react";
import { useRef, useState } from "react";

import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";
import { progressBetween, useScrollFrame } from "@/lib/hooks/useScrollFrame";
import { cn } from "@/lib/utils";

// "How it works", told by scrolling. The section is several screens tall and
// its content pins in place, while scroll position types the ticker, traces
// the price line, opens the forecast range and fills in the backtest.
//
// The pinning lives in globals.css (.story) behind PINNED, the same query as
// here. When it does not match (reduced motion, very short screens) or without
// JavaScript, the section is an ordinary one showing the finished state.

const PINNED = "(prefers-reduced-motion: no-preference) and (min-height: 640px)";

const STEPS = [
  {
    title: "Search any ticker",
    description:
      "Autocomplete handles exchange suffixes such as BRK-B and VFV.TO. Quotes are live and history goes back up to five years.",
  },
  {
    title: "Read the full picture",
    description:
      "Price history, technical indicators, the forecast with its confidence and reasoning, risk factors and news sentiment, all on one page.",
  },
  {
    title: "Check it before you trust it",
    description:
      "Run a walk-forward backtest on that ticker and see how often the model was right compared with naive baselines. The losing runs are shown too.",
  },
];

// Illustrative figures; the panel is labelled as an example.
const TICKER = "AAPL";
const CONFIDENCE = 63;
const PRICE_PATH =
  "M0 168 L18 160 L36 166 L54 148 L72 153 L90 134 L108 142 L126 146 L144 126 L162 118 L180 128 L198 121 L216 102 L234 110 L252 114 L270 96 L288 88 L306 97 L324 84 L342 90 L360 76";
const RUNS = "110100111011001011010101".split("").map((r) => r === "1");
const HITS = RUNS.filter(Boolean).length;

export function ScrollStory() {
  const section = useRef<HTMLElement>(null);
  const ticker = useRef<HTMLSpanElement>(null);
  const line = useRef<SVGPathElement>(null);
  const cone = useRef<SVGGElement>(null);
  const confidence = useRef<HTMLSpanElement>(null);
  const forecast = useRef<HTMLDivElement>(null);
  const backtest = useRef<HTMLDivElement>(null);
  const cells = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(STEPS.length - 1);

  useScrollFrame(() => {
    const el = section.current;
    if (!el) return;
    let p = 1;
    if (window.matchMedia(PINNED).matches) {
      const rect = el.getBoundingClientRect();
      p = progressBetween(-rect.top, 0, rect.height - window.innerHeight);
    }

    const typed = Math.round(progressBetween(p, 0.02, 0.18) * TICKER.length);
    const traced = progressBetween(p, 0.2, 0.46);
    const opened = progressBetween(p, 0.46, 0.62);
    const tested = progressBetween(p, 0.68, 0.94);

    if (ticker.current) ticker.current.textContent = TICKER.slice(0, typed);
    if (line.current) line.current.style.strokeDashoffset = String(1 - traced);
    if (cone.current) cone.current.style.clipPath = `inset(0 ${(1 - opened) * 100}% 0 0)`;
    if (confidence.current) confidence.current.textContent = `${Math.round(opened * CONFIDENCE)}%`;
    if (forecast.current) forecast.current.style.opacity = String(0.25 + opened * 0.75);
    if (backtest.current) {
      const shown = progressBetween(p, 0.64, 0.72);
      backtest.current.style.opacity = String(0.25 + shown * 0.75);
    }
    if (cells.current) {
      const filled = Math.round(tested * RUNS.length);
      Array.from(cells.current.children).forEach((cell, i) =>
        cell.toggleAttribute("data-on", i < filled),
      );
    }
    if (rail.current) rail.current.style.transform = `scaleY(${p})`;
    setActive(p < 0.2 ? 0 : p < 0.64 ? 1 : 2);
  });

  return (
    <section ref={section} aria-labelledby="steps-heading" className="story">
      <div className="story-pin mx-auto grid max-w-6xl content-center gap-6 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-16">
        <div>
          <Reveal group>
            <p className="reveal-item text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              How it works
            </p>
            <h2
              id="steps-heading"
              className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl"
            >
              <Words text="From a ticker symbol to a forecast you can check." start={1} />
            </h2>
          </Reveal>
          <div className="relative mt-6 pl-6 lg:mt-10">
            <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 rounded bg-border" />
            <span
              ref={rail}
              aria-hidden
              className="absolute inset-y-0 left-0 w-0.5 origin-top rounded bg-accent"
            />
            <ol className="space-y-3 lg:space-y-6">
              {STEPS.map(({ title, description }, i) => (
                <li key={title} data-active={active === i || undefined} className="story-step">
                  <h3 className="font-semibold lg:text-lg">
                    <span className="mr-3 font-mono text-sm text-accent">{i + 1}</span>
                    {title}
                  </h3>
                  <div className="story-desc">
                    <p className="overflow-hidden text-sm leading-relaxed text-muted-foreground">
                      <span className="block pt-1.5">{description}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div
          role="img"
          aria-label="Example: searching a ticker, reading its price history and forecast range, then checking a backtest"
          className="rounded-xl border border-border bg-card p-4 shadow-xl shadow-black/5 dark:shadow-black/30 sm:p-6"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 flex-1 items-center gap-2.5 rounded-lg border border-border bg-background px-3 text-sm font-semibold">
              <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span>
                <span ref={ticker}>{TICKER}</span>
                <span
                  className={cn(
                    "intro-caret ml-0.5 inline-block h-4 w-0.5 translate-y-[3px] bg-accent",
                    active !== 0 && "invisible",
                  )}
                />
              </span>
            </div>
            <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              Example
            </span>
          </div>

          <svg viewBox="0 0 520 200" className="mt-4 w-full" aria-hidden>
            {[40, 90, 140, 190].map((y) => (
              <line key={y} x1="0" x2="520" y1={y} y2={y} stroke="hsl(var(--border))" />
            ))}
            <g ref={cone}>
              {/* Transparent box, so the clip above measures the cone's own area. */}
              <rect x="360" y="10" width="160" height="150" fill="none" />
              <path d="M360 76 L510 18 L510 118 Z" fill="hsl(var(--accent) / 0.16)" />
              <path
                d="M360 76 L510 62"
                stroke="hsl(var(--accent))"
                strokeWidth="2.5"
                strokeDasharray="6 6"
              />
            </g>
            <path
              ref={line}
              d={PRICE_PATH}
              pathLength={1}
              strokeDasharray={1}
              fill="none"
              stroke="hsl(var(--accent))"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>

          <div ref={forecast} className="mt-3 flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">7-day range, with confidence</span>
            <span ref={confidence} className="text-xl font-bold tabular-nums">
              {CONFIDENCE}%
            </span>
          </div>

          <div ref={backtest} className="mt-3 border-t border-border pt-3">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted-foreground">Walk-forward backtest</span>
              <span className="font-semibold tabular-nums">
                {HITS} of {RUNS.length} calls right
              </span>
            </div>
            <div ref={cells} className="mt-3 grid grid-cols-12 gap-1.5">
              {RUNS.map((hit, i) => (
                <span
                  key={i}
                  data-on=""
                  className={cn("story-cell h-4 rounded-sm", hit ? "bg-bullish" : "bg-bearish")}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
