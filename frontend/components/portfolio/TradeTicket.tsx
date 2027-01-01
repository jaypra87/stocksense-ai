"use client";

import { ArrowRight, ArrowUpDown, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { pnlColor } from "@/components/charts/Change";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { HoldToConfirm } from "@/components/ui/HoldToConfirm";
import { Modal, type ModalHandle } from "@/components/ui/Modal";
import { RubberSlider } from "@/components/ui/RubberSlider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api/client";
import { fmtCurrency, fmtPercent, fmtShares } from "@/lib/format";
import { usePortfolio, usePortfolioMutations } from "@/lib/hooks/usePortfolio";
import { useQuote } from "@/lib/hooks/useStocks";
import { pulse } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Trade, TradeOrder, TradeSide } from "@/types/portfolio";

const SIDES = ["buy", "sell"] as const;
const SIDE_LABELS = { buy: "Buy", sell: "Sell" } as const;
const PRESETS = [10, 25, 50, 100] as const;

type Mode = "shares" | "dollars";

// The ledger's precision.
const SHARE_DECIMALS = 6;

const floorTo = (value: number, decimals: number) => {
  const unit = 10 ** decimals;
  return Math.floor(value * unit + 1e-6) / unit;
};

interface TicketProps {
  ticker: string;
  onClose: () => void;
  initialSide?: TradeSide;
  /** Pre-filled share count, for a draft handed over from Stock-man. */
  initialQuantity?: number;
}

export function TradeTicket({ open, ...props }: TicketProps & { open: boolean }) {
  return open ? <Ticket {...props} /> : null;
}

// One big number in the middle, typed or dragged, with what it does to the
// account underneath. A filled order turns into its own receipt.
function Ticket({ ticker, onClose, initialSide = "buy", initialQuantity }: TicketProps) {
  const quote = useQuote(ticker);
  const portfolio = usePortfolio();
  const { trade } = usePortfolioMutations();
  const titleId = useId();
  const modal = useRef<ModalHandle>(null);
  const input = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);

  const [side, setSide] = useState<TradeSide>(initialSide);
  const [mode, setMode] = useState<Mode>("shares");
  const [raw, setRaw] = useState(initialQuantity ? String(initialQuantity) : "");
  // "Everything" is remembered as such, so rounding and a price that moves
  // before the fill cannot leave a sliver behind or overshoot the cash.
  const [everything, setEverything] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [filled, setFilled] = useState<Trade | null>(null);

  useEffect(() => input.current?.focus(), []);

  const price = quote.data?.price;
  const ccy = quote.data?.currency ?? "USD";
  const cash = portfolio.data?.cash ?? 0;
  const held = portfolio.data?.positions.find((p) => p.ticker === ticker)?.quantity ?? 0;
  const buying = side === "buy";

  const entered = Number(raw);
  const valid = raw !== "" && Number.isFinite(entered) && entered > 0;
  const shares =
    !valid || !price
      ? 0
      : everything
        ? buying
          ? cash / price
          : held
        : mode === "shares"
          ? entered
          : entered / price;
  const total = shares * (price ?? 0);
  const over = buying ? total > cash + 0.005 : shares > held + 1e-6;
  const ready = valid && !over && !!price;
  const limit = buying ? cash : held * (price ?? 0);
  const percent = limit > 0 ? (total / limit) * 100 : 0;

  function enter(text: string) {
    setRaw(text);
    setEverything(false);
    setError(null);
  }

  function takePercent(p: number) {
    if (!price) return;
    setError(null);
    setEverything(p === 100);
    const money = (limit * p) / 100;
    const amount =
      mode === "dollars"
        ? floorTo(money, p === 100 || limit < 1000 ? 2 : 0)
        : p === 100 && !buying
          ? held
          : floorTo(money / price, p === 100 ? SHARE_DECIMALS : 4);
    setRaw(amount > 0 ? String(amount) : "");
  }

  function switchMode() {
    const next = mode === "shares" ? "dollars" : "shares";
    if (valid && price) {
      const amount = next === "dollars" ? floorTo(total, 2) : floorTo(shares, SHARE_DECIMALS);
      setRaw(amount > 0 ? String(amount) : "");
    }
    setMode(next);
    input.current?.focus();
  }

  function order(): TradeOrder {
    if (everything) {
      return buying ? { ticker, side, amount: floorTo(cash, 2) } : { ticker, side, quantity: held };
    }
    return mode === "shares"
      ? { ticker, side, quantity: Number(entered.toFixed(SHARE_DECIMALS)) }
      : { ticker, side, amount: entered };
  }

  // Enter in the amount moves on to the button; it does not place the order.
  function submit(e: React.FormEvent) {
    e.preventDefault();
    confirm.current?.focus();
  }

  function place() {
    if (!ready || placing) return;
    setPlacing(true);
    trade.mutate(order(), {
      onSuccess: setFilled,
      onError: (err) => {
        setPlacing(false);
        setError(err instanceof ApiError ? err.message : "The order couldn't be placed.");
      },
    });
  }

  const problem =
    error ??
    (over
      ? buying
        ? `That's more than the ${fmtCurrency(cash, ccy)} of cash you have.`
        : `You hold ${fmtShares(held)} shares of ${ticker}.`
      : null);

  return (
    <Modal ref={modal} onClose={onClose} labelledBy={titleId}>
      {filled ? (
        <Receipt
          fill={filled}
          currency={ccy}
          titleId={titleId}
          onDone={() => modal.current?.close()}
        />
      ) : (
        <form onSubmit={submit} className="px-5 pb-5 pt-2 sm:px-6 sm:pt-5">
          <div className="flex items-center gap-3">
            <TickerLogo ticker={ticker} size="lg" />
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="font-bold leading-tight">
                Paper trade {ticker}
              </h2>
              {quote.isLoading ? (
                <Skeleton className="mt-1 h-4 w-32" />
              ) : quote.data ? (
                <p className="mt-0.5 flex gap-1.5 text-sm tabular-nums">
                  {fmtCurrency(quote.data.price, ccy)}
                  {quote.data.change_percent != null && (
                    <span className={pnlColor(quote.data.change_percent)}>
                      {fmtPercent(quote.data.change_percent)}
                    </span>
                  )}
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-bearish">Live price unavailable</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => modal.current?.close()}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="mt-6 flex justify-center">
            <SegmentedControl
              options={SIDES}
              value={side}
              onChange={(s) => {
                setSide(s);
                setRaw("");
                setEverything(false);
                setError(null);
              }}
              label="Order side"
              labels={SIDE_LABELS}
            />
          </div>

          <label
            className={cn(
              "mt-6 flex cursor-text items-baseline justify-center gap-0.5 font-bold tracking-tight transition-[color,font-size] duration-300",
              raw.length > 8 ? "text-4xl" : "text-6xl",
              problem && "text-bearish",
            )}
          >
            <span className="sr-only">
              {mode === "shares" ? "Number of shares" : `Amount in ${ccy}`}
            </span>
            {mode === "dollars" && (
              <span aria-hidden className={cn(!raw && "text-muted-foreground/50")}>
                {ccy === "USD" ? "$" : ccy}
              </span>
            )}
            <AmountInput
              ref={input}
              value={raw}
              onValue={enter}
              aria-invalid={problem ? true : undefined}
              aria-describedby={`${titleId}-note`}
            />
          </label>

          <div className="mt-2 flex justify-center">
            <button
              type="button"
              onClick={switchMode}
              disabled={!price}
              aria-label={mode === "shares" ? "Enter dollars instead" : "Enter shares instead"}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium tabular-nums text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowUpDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-500",
                  mode === "dollars" && "rotate-180",
                )}
                aria-hidden
              />
              <span key={mode} className="blur-in">
                {mode === "shares"
                  ? `shares, ${fmtCurrency(total, ccy)}`
                  : `${fmtShares(shares)} shares`}
              </span>
            </button>
          </div>

          <div className="mt-6">
            <RubberSlider
              value={percent}
              onChange={takePercent}
              disabled={!price || limit <= 0}
              label={buying ? "Share of your cash" : "Share of your holding"}
              valueText={`${Math.round(percent)}%`}
            />
            <div className="mt-2 grid grid-cols-4 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={!price || limit <= 0}
                  onClick={(e) => {
                    takePercent(p);
                    pulse(e.currentTarget);
                  }}
                  className="rounded-lg bg-muted py-1.5 text-xs font-semibold tabular-nums text-muted-foreground transition-colors hover:bg-accent/10 hover:text-accent disabled:pointer-events-none disabled:opacity-40"
                >
                  {p === 100 ? "Max" : `${p}%`}
                </button>
              ))}
            </div>
          </div>

          <p
            id={`${titleId}-note`}
            role={problem ? "alert" : undefined}
            className={cn(
              "mt-4 min-h-5 text-center text-sm",
              problem ? "text-bearish" : "text-muted-foreground",
            )}
          >
            {problem ??
              (!buying && portfolio.data && held === 0
                ? `You don't hold any ${ticker} yet.`
                : buying
                  ? "Slide to choose how much of your cash to use."
                  : "Slide to choose how much of your holding to sell.")}
          </p>

          <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
            <Shift
              label="Cash"
              from={fmtCurrency(cash, ccy)}
              to={
                valid && !over
                  ? fmtCurrency(Math.max(0, buying ? cash - total : cash + total), ccy)
                  : null
              }
            />
            <Shift
              label={`${ticker} shares`}
              from={fmtShares(held)}
              to={valid && !over ? fmtShares(buying ? held + shares : held - shares) : null}
            />
          </dl>

          <HoldToConfirm
            key={side}
            ref={confirm}
            action={`${side} ${ticker}`}
            onConfirm={place}
            pending={placing}
            disabled={!ready}
            className="mt-5"
          />
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Paper money only. Fills use delayed quotes and ignore fees and market hours.
          </p>
        </form>
      )}
    </Modal>
  );
}

// A figure now, and what the order would make it.
function Shift({ label, from, to }: { label: string; from: string; to: string | null }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-2 font-medium tabular-nums">
        <span className={cn("transition-colors duration-300", to && "text-muted-foreground")}>
          {from}
        </span>
        {to && (
          <span className="swap-in flex items-center gap-2">
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-label="becomes" />
            {to}
          </span>
        )}
      </dd>
    </div>
  );
}

function Receipt({
  fill,
  currency,
  titleId,
  onDone,
}: {
  fill: Trade;
  currency: string;
  titleId: string;
  onDone: () => void;
}) {
  const done = useRef<HTMLButtonElement>(null);
  useEffect(() => done.current?.focus(), []);

  return (
    <div className="blur-in px-6 pb-6 pt-8 text-center sm:pt-12">
      <div className="relative mx-auto h-20 w-20" aria-hidden>
        <span className="confirm-ring absolute inset-0 rounded-full bg-bullish/40 opacity-0" />
        <span
          className="confirm-ring absolute inset-0 rounded-full bg-bullish/30 opacity-0"
          style={{ animationDelay: "0.25s" }}
        />
        <svg viewBox="0 0 80 80" fill="none" className="relative h-full w-full">
          <circle cx="40" cy="40" r="40" className="fill-bullish" />
          <path
            d="M25 41.5 35.5 52 56 30"
            pathLength={1}
            className="confirm-tick stroke-background"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div role="status">
        <h2 id={titleId} className="mt-7 text-2xl font-bold tracking-tight">
          {fill.side === "buy" ? "Bought" : "Sold"} {fmtShares(fill.quantity)} {fill.ticker}
        </h2>
        <p className="mt-1.5 text-sm tabular-nums text-muted-foreground">
          {fmtCurrency(fill.total, currency)} in total, at {fmtCurrency(fill.price, currency)} a
          share
        </p>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3">
        <Link
          href="/portfolio"
          onClick={onDone}
          className="flex h-11 items-center justify-center rounded-xl border border-border text-sm font-semibold transition-colors hover:bg-card-hover"
        >
          View portfolio
        </Link>
        <Button
          ref={done}
          type="button"
          className="h-11 rounded-xl"
          onClick={onDone}
          // Enter may still be down from holding to confirm.
          onKeyDown={(e) => e.repeat && e.preventDefault()}
        >
          Done
        </Button>
      </div>
    </div>
  );
}
