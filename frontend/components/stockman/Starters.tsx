"use client";

import { Briefcase, Gauge, LineChart, type LucideIcon, Newspaper } from "lucide-react";

import { usePortfolio } from "@/lib/hooks/usePortfolio";
import { useWatchlist } from "@/lib/hooks/useWatchlist";

const FALLBACK = ["NVDA", "AAPL", "MSFT", "TSLA"];

// Quick replies under Stock-man's greeting, about the user's own stocks where
// there are any.
export function Starters({
  onPick,
  disabled,
}: {
  onPick: (text: string) => void;
  disabled: boolean;
}) {
  const portfolio = usePortfolio();
  const watchlist = useWatchlist();
  // Wait for both, so the questions do not change under the cursor.
  if (portfolio.isLoading || watchlist.isLoading) return null;

  const held = [...(portfolio.data?.positions ?? [])]
    .sort((a, b) => b.market_value - a.market_value)
    .map((p) => p.ticker);
  const watched = (watchlist.data ?? []).map((w) => w.ticker);
  const [a, b, c, d] = [...new Set([...held, ...watched, ...FALLBACK])];

  const starters: { Icon: LucideIcon; question: string }[] = [
    { Icon: Briefcase, question: "How is my paper portfolio doing?" },
    { Icon: Gauge, question: `Is ${a} risky right now?` },
    { Icon: LineChart, question: `Compare the 7-day forecast for ${b} and ${c}` },
    { Icon: Newspaper, question: `What's the news sentiment on ${d}?` },
  ];

  return (
    <ul className="flex flex-wrap gap-2" aria-label="Suggested questions">
      {starters.map(({ Icon, question }, i) => (
        <li key={question} className="bubble-in" style={{ animationDelay: `${i * 80}ms` }}>
          <button
            type="button"
            onClick={() => onPick(question)}
            disabled={disabled}
            className="flex items-center gap-2 rounded-full border border-accent/40 px-3.5 py-2 text-left text-sm font-medium text-accent transition-[background-color,color,transform] duration-200 hover:bg-accent hover:text-accent-foreground active:scale-95 disabled:opacity-50"
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {question}
          </button>
        </li>
      ))}
    </ul>
  );
}
