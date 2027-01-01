"use client";

import { Check, ChevronsRight } from "lucide-react";
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from "react";

import { IconSwap } from "@/components/ui/IconSwap";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils";

const HOLD_MS = 1200;
const HANDLE_PX = 56; // width of .hold-fill at rest

// A button that has to be meant: it fills while held, and only acts once full.
// Swiping the handle along fills it faster; letting go early empties it again.
// Holding Enter or Space works too. Assistive technology, which can only send
// a plain click, confirms with that.
export const HoldToConfirm = forwardRef<
  HTMLButtonElement,
  {
    /** What happens, e.g. "buy NVDA"; reads after "Hold or swipe to". */
    action: string;
    onConfirm: () => void;
    /** The action is running; the button stays full. */
    pending: boolean;
    disabled?: boolean;
    className?: string;
  }
>(function HoldToConfirm({ action, onConfirm, pending, disabled = false, className }, ref) {
  const button = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => button.current!);
  const hintId = useId();
  const [holding, setHolding] = useState(false);
  const [letGo, setLetGo] = useState(false);
  const hold = useRef<{ since: number; x: number; swiped: number; frame: number } | null>(null);

  // The frame loop outlives renders (prices refresh mid-hold), so it reads the
  // current props from here.
  const latest = useRef({ onConfirm, disabled });
  useEffect(() => {
    latest.current = { onConfirm, disabled };
  });
  useEffect(
    () => () => {
      if (hold.current) cancelAnimationFrame(hold.current.frame);
    },
    [],
  );

  const fill = (p: number) => button.current?.style.setProperty("--p", String(p));

  function start(x: number) {
    if (hold.current || disabled || pending) return;
    setHolding(true);
    setLetGo(false);
    const tick = (now: number) => {
      const h = hold.current;
      if (!h) return;
      if (latest.current.disabled) return stop();
      const p = Math.min(1, Math.max(h.swiped, (now - h.since) / HOLD_MS));
      fill(p);
      if (p < 1) {
        h.frame = requestAnimationFrame(tick);
        return;
      }
      hold.current = null;
      setHolding(false);
      latest.current.onConfirm();
    };
    hold.current = { since: performance.now(), x, swiped: 0, frame: requestAnimationFrame(tick) };
  }

  function stop() {
    if (!hold.current) return;
    cancelAnimationFrame(hold.current.frame);
    hold.current = null;
    setHolding(false);
    setLetGo(true);
    fill(0);
  }

  // Empties again after a failed attempt.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) fill(0);
    wasPending.current = pending;
  }, [pending]);

  const label = pending
    ? "Placing your order"
    : letGo && !holding && !disabled
      ? `Keep holding to ${action}`
      : `Hold or swipe to ${action}`;
  const isHoldKey = (e: React.KeyboardEvent) => e.key === "Enter" || e.key === " ";

  return (
    <>
      <button
        ref={button}
        type="button"
        disabled={disabled && !pending}
        aria-busy={pending || undefined}
        aria-describedby={hintId}
        data-holding={holding || undefined}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start(e.clientX);
        }}
        onPointerMove={(e) => {
          const h = hold.current;
          if (!h) return;
          h.swiped = (e.clientX - h.x) / (e.currentTarget.offsetWidth - HANDLE_PX);
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if (!isHoldKey(e)) return;
          e.preventDefault();
          if (!e.repeat) start(0);
        }}
        onKeyUp={(e) => {
          if (!isHoldKey(e)) return;
          e.preventDefault();
          stop();
        }}
        onBlur={stop}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          // No pointer and no key behind it: a screen reader's activation.
          if (e.detail === 0 && !hold.current && !pending) onConfirm();
        }}
        className={cn(
          "hold-confirm relative block h-14 w-full touch-none select-none overflow-hidden rounded-2xl bg-muted text-base font-semibold transition-opacity disabled:opacity-50",
          className,
        )}
      >
        <span className="flex h-full items-center justify-center pl-14 pr-4">{label}</span>
        {/* Wipes the label away as it advances, so the handle has clear room. */}
        <span
          aria-hidden
          className="hold-fill absolute inset-0 flex items-center justify-center bg-accent px-14 text-accent-foreground"
        >
          {pending && <span className="blur-in">{label}</span>}
        </span>
        <span
          aria-hidden
          className="hold-handle absolute inset-y-0 left-0 flex w-14 items-center justify-center text-accent-foreground"
        >
          {pending ? (
            <Spinner className="h-5 w-5" />
          ) : (
            <IconSwap
              active={holding}
              off={<ChevronsRight className="h-5 w-5" />}
              on={<Check className="h-5 w-5" />}
            />
          )}
        </span>
      </button>
      <span id={hintId} className="sr-only">
        Press and hold until the button is full. Letting go sooner cancels.
      </span>
    </>
  );
});
