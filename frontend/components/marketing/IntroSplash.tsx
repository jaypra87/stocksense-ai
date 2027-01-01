"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { progressBetween, useScrollFrame } from "@/lib/hooks/useScrollFrame";
import { cn } from "@/lib/utils";

// Full-screen opening panel for the landing page. The mark draws itself (tile
// scales in, the price line is stroked left to right, then the arrow head),
// after which the name is typed out, and finally the scroll cue appears.
//
// Scrolling then carries the mark and the name up into the header, where they
// land exactly on the header's own logo. Until they land, html[data-intro]
// (globals.css) keeps that logo and the nav hidden; the swap happens in the
// frame they line up. Scrolling back lifts them out again, and the mark
// redraws itself once the panel is back at rest.
//
// Timings are shared between the CSS keyframes on the SVG and the typing
// timer here: the line finishes drawing at ~1.2s, typing starts then.

const NAME = "StockSense";
const SUFFIX = "AI";
const FULL = `${NAME} ${SUFFIX}`;
const TYPING_START_MS = 1200;
const TYPING_STEP_MS = 75;

// Share of the panel's height scrolled by the time the logo has docked.
const DOCK_AT = 0.6;

// Moves `el` from its place in the panel toward `target`, t from 0 to 1. The
// element's own transform is cleared first so its natural box can be measured.
// tx and ty let an element travel on a curve instead of a straight line.
function dock(el: HTMLElement, target: Element, t: number, tx = t, ty = t) {
  el.style.transform = "none";
  if (t === 0) return;
  const from = el.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const x = (to.left - from.left) * tx;
  const y = (to.top - from.top) * ty;
  const scale = 1 + (to.width / from.width - 1) * t;
  el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}

export function IntroSplash() {
  const ref = useRef<HTMLElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLParagraphElement>(null);
  const cue = useRef<HTMLButtonElement>(null);
  const [typed, setTyped] = useState(0);
  const [done, setDone] = useState(false);
  const [run, setRun] = useState(0);
  const wasDocked = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => document.documentElement.removeAttribute("data-intro"), []);

  useScrollFrame(() => {
    const el = ref.current;
    if (!el || !mark.current || !name.current || !cue.current) return;
    const p = progressBetween(window.scrollY, 0, el.offsetHeight * DOCK_AT);
    const docked = p === 1;
    document.documentElement.toggleAttribute("data-intro", !docked);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Leaving mid-sequence: finish the name so a whole wordmark travels.
    if (p > 0) {
      timers.current.forEach(clearTimeout);
      setTyped(FULL.length);
      setDone(true);
    }
    if (docked) wasDocked.current = true;
    else if (p === 0 && wasDocked.current) {
      wasDocked.current = false;
      setRun((n) => n + 1);
    }

    const targetMark = document.querySelector(".site-header [data-logo-mark]");
    const targetName = document.querySelector(".site-header [data-logo-name]");
    if (!targetMark || !targetName) return;
    const t = p * p * (3 - 2 * p);
    dock(mark.current, targetMark, t);
    // The name swings out to the right first and then up, so it comes in beside
    // the mark rather than through it.
    dock(name.current, targetName, t, 1 - (1 - t) ** 4, t ** 5);
    mark.current.style.visibility = name.current.style.visibility = docked ? "hidden" : "";
    cue.current.style.translate = `0 ${p * 40}px`;
    cue.current.style.visibility = p > 0.25 ? "hidden" : "";
  });

  // Typewriter. Under reduced motion the name simply appears.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(FULL.length);
      setDone(true);
      return;
    }
    const queue = timers.current;
    for (let i = 1; i <= FULL.length; i++) {
      queue.push(setTimeout(() => setTyped(i), TYPING_START_MS + i * TYPING_STEP_MS));
    }
    // Keep the caret blinking briefly after the last letter, then drop it.
    queue.push(
      setTimeout(() => setDone(true), TYPING_START_MS + FULL.length * TYPING_STEP_MS + 900),
    );
    return () => {
      queue.forEach(clearTimeout);
      queue.length = 0;
    };
  }, []);

  function scrollOn() {
    document.getElementById("hero")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const shown = FULL.slice(0, typed);
  const namePart = shown.slice(0, NAME.length);
  const suffixPart = shown.length > NAME.length + 1 ? shown.slice(NAME.length + 1) : "";
  const space = shown.length > NAME.length ? " " : "";

  return (
    <section
      ref={ref}
      aria-label="Welcome"
      className="intro-panel relative flex flex-col items-center justify-center border-b border-border px-4"
    >
      {/* Above the header (z-30) so the logo passes over it as it lands. The
          docking transform sits on the outer elements; the opening animation
          runs on the inner ones, which `run` remounts to replay it. */}
      <div className="pointer-events-none relative z-40 flex flex-col items-center gap-8 sm:gap-10">
        <span ref={mark} className="block origin-top-left will-change-transform">
          <span
            key={run}
            className={cn(
              "flex h-32 w-32 items-center justify-center rounded-[28%] bg-accent/15 sm:h-40 sm:w-40 lg:h-48 lg:w-48",
              run === 0 && "intro-tile",
            )}
          >
            <svg
              viewBox="0 0 32 32"
              className="h-20 w-20 sm:h-24 sm:w-24 lg:h-28 lg:w-28"
              aria-hidden
            >
              <path
                d="M6 22 L12 15 L16 18 L26 8"
                pathLength={1}
                className="intro-line"
                fill="none"
                stroke="hsl(var(--accent))"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M20 8 H26 V14"
                pathLength={1}
                className="intro-arrow"
                fill="none"
                stroke="hsl(var(--accent))"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </span>

        {/* The full name is always in the DOM for assistive tech and crawlers;
            the visible copy is the typed portion plus a caret. */}
        <p
          ref={name}
          className="origin-top-left text-5xl font-bold tracking-tight will-change-transform sm:text-6xl lg:text-7xl"
        >
          <span className="sr-only">{FULL}</span>
          <span aria-hidden className="whitespace-pre">
            {namePart}
            {space}
            <span className="text-accent">{suffixPart}</span>
            <span
              className={cn(
                "intro-caret ml-0.5 inline-block w-[3px] translate-y-[0.08em] rounded-sm bg-accent align-baseline",
                "h-[0.85em]",
                done && "hidden",
              )}
            />
          </span>
        </p>
      </div>

      <button
        ref={cue}
        type="button"
        onClick={scrollOn}
        className={cn(
          "absolute bottom-8 flex flex-col items-center gap-1 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground transition-opacity duration-700 hover:text-foreground",
          done ? "opacity-100" : "opacity-0",
        )}
      >
        Scroll
        <ChevronDown className="h-5 w-5 animate-bounce motion-reduce:animate-none" aria-hidden />
      </button>
    </section>
  );
}
