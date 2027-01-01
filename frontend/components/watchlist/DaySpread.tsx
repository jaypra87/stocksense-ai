import Link from "next/link";

import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { fmtPercent } from "@/lib/format";

const LANE_PX = 54;
const GAP = 9; // percent of the width two logos need between them

// Every saved stock placed along one line by today's move, losers to the left
// and gainers to the right. Ones that would overlap stack upwards.
export function DaySpread({ moves }: { moves: { ticker: string; change: number }[] }) {
  const reach = Math.max(1, ...moves.map((m) => Math.abs(m.change))) * 1.05;
  const lanes: number[] = [];
  const placed = [...moves]
    .sort((a, b) => a.change - b.change)
    .map((m) => {
      const x = 50 + (m.change / reach) * 45;
      let lane = lanes.findIndex((last) => x - last >= GAP);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = x;
      return { ...m, x, lane };
    });

  return (
    <Reveal>
      <div className="relative" style={{ height: lanes.length * LANE_PX + 12 }}>
        <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-border" />
        {placed.map((m, i) => (
          <Link
            key={m.ticker}
            href={`/stocks/${m.ticker}`}
            aria-label={`${m.ticker}, ${fmtPercent(m.change)} today`}
            title={`${m.ticker} ${fmtPercent(m.change)}`}
            className="spread-dot group absolute flex w-12 -translate-x-1/2 flex-col items-center hover:z-10"
            style={
              { left: `${m.x}%`, bottom: m.lane * LANE_PX + 8, "--i": i } as React.CSSProperties
            }
          >
            <TickerLogo
              ticker={m.ticker}
              className="transition-transform duration-300 group-hover:scale-125"
            />
            <span className="mt-0.5 text-[10px] font-semibold text-muted-foreground group-hover:text-foreground">
              {m.ticker}
            </span>
          </Link>
        ))}
      </div>
      <div
        className="h-1 rounded-full bg-gradient-to-r from-bearish via-muted to-bullish"
        aria-hidden
      />
      <div className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground">
        <span>{fmtPercent(-reach)}</span>
        <span>unchanged</span>
        <span>{fmtPercent(reach)}</span>
      </div>
    </Reveal>
  );
}
