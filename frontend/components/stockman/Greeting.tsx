"use client";

import { useEffect, useState } from "react";

import { Bubble, TypingDots } from "@/components/stockman/Bubble";
import { Starters } from "@/components/stockman/Starters";
import { prefersReducedMotion } from "@/lib/motion";

const LINES = [
  "Hi, I'm Stock-man. I answer with this app's own quotes, forecasts, risk scores and news, and I show where every number came from.",
  "I can draft paper trades too, but only you can place them. What would you like to know?",
];
const TYPING_MS = 650;

// An empty thread opens with Stock-man typing his first messages. The dock,
// which people open and close often, shows them at once.
export function Greeting({
  typed,
  onPick,
  disabled,
}: {
  typed: boolean;
  onPick: (text: string) => void;
  disabled: boolean;
}) {
  const [said, setSaid] = useState(() => (typed && !prefersReducedMotion() ? 0 : LINES.length));
  const finished = said >= LINES.length;

  useEffect(() => {
    if (finished) return;
    const timer = window.setTimeout(() => setSaid((n) => n + 1), TYPING_MS);
    return () => window.clearTimeout(timer);
  }, [said, finished]);

  return (
    <div className="space-y-2">
      {LINES.slice(0, said).map((line, i) => (
        <Bubble key={line} from="stockman" avatar={i === 0}>
          {line}
        </Bubble>
      ))}
      {!finished && (
        <Bubble key={`typing-${said}`} from="stockman" avatar={said === 0} live>
          <TypingDots />
        </Bubble>
      )}
      {finished && (
        <div className="pl-[2.375rem] pt-2">
          <Starters onPick={onPick} disabled={disabled} />
        </div>
      )}
    </div>
  );
}
