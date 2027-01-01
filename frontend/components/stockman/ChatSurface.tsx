"use client";

import { AlertCircle, ArrowUp } from "lucide-react";
import { useRef, useState } from "react";

import { Bubble, TypingDots } from "@/components/stockman/Bubble";
import { Greeting } from "@/components/stockman/Greeting";
import { Markdown } from "@/components/stockman/Markdown";
import { StockmanMark } from "@/components/stockman/StockmanMark";
import { ToolCallChip } from "@/components/stockman/ToolCallChip";
import { isTradeProposal, TradeProposalCard } from "@/components/stockman/TradeProposalCard";
import { IconSwap } from "@/components/ui/IconSwap";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { useFollow } from "@/lib/hooks/useFollow";
import { useChat, useStockmanStatus } from "@/lib/hooks/useStockman";
import { pulse } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { ChatTurn } from "@/types/stockman";

const MAX_LENGTH = 2000;

// One thread and the box to write in, filling whatever holds it. `page` is the
// roomier version on /stock-man, with its own header; the dock has one already.
export function ChatSurface({
  conversationId,
  onCreated,
  className,
  page = false,
  autoFocus = false,
}: {
  conversationId: string | null;
  onCreated?: (id: string) => void;
  className?: string;
  page?: boolean;
  autoFocus?: boolean;
}) {
  const status = useStockmanStatus();
  const { turns, send, busy, loading } = useChat(conversationId, onCreated);
  const [draft, setDraft] = useState("");
  const sendButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const offline = status.data ? !status.data.enabled : false;
  const last = turns[turns.length - 1];

  // Results count too: a drafted trade gets its card once its result is read.
  const results = last?.tools.filter((t) => t.result !== undefined).length;
  const end = useFollow(
    turns.length,
    [last?.text.length, last?.tools.length, results, last?.error].join("/"),
  );

  function submit(text = draft) {
    if (!text.trim() || busy || offline) return;
    setDraft("");
    if (input.current) input.current.style.height = "auto";
    pulse(sendButton.current);
    void send(text);
    input.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      {page && <ChatHeader busy={busy} offline={offline} />}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Short threads sit at the foot, next to the box, and grow upwards. */}
        <div
          className={cn(
            "flex min-h-full flex-col justify-end gap-4 py-4",
            page ? "px-1 text-[15px] leading-relaxed sm:px-4" : "px-4 text-sm",
          )}
        >
          {offline && (
            <div className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/5 px-3 py-2.5 text-sm">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
              <span>Stock-man is offline: no model API key is configured on the server.</span>
            </div>
          )}

          {loading ? (
            <>
              <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
              <Skeleton className="ml-10 h-28 w-2/3 rounded-2xl" />
            </>
          ) : turns.length === 0 ? (
            <Greeting typed={page} onPick={submit} disabled={offline} />
          ) : (
            // By position, not id: a finished answer is re-read from the server
            // under new ids, and must not play its entrance a second time.
            turns.map((turn, i) =>
              turn.role === "user" ? (
                <Bubble key={i} from="user">
                  {turn.text}
                </Bubble>
              ) : (
                <Answer key={i} turn={turn} />
              ),
            )
          )}
          <div ref={end} />
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={page ? "pt-3 sm:px-4" : "border-t border-border px-3 pb-3 pt-2"}
      >
        <div
          className={cn(
            "flex items-end gap-2 border border-border transition-[border-color,box-shadow] duration-300 focus-within:border-accent focus-within:ring-2 focus-within:ring-ring/40",
            page
              ? "rounded-3xl bg-card p-2 pl-5 shadow-sm"
              : "rounded-xl bg-background/60 px-3 py-2",
          )}
        >
          <textarea
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={onKeyDown}
            rows={1}
            autoFocus={autoFocus}
            placeholder={offline ? "Stock-man is offline" : "Message Stock-man…"}
            aria-label="Message Stock-man"
            disabled={offline}
            className={cn(
              "max-h-32 min-h-[24px] flex-1 resize-none self-center bg-transparent leading-6 outline-none placeholder:text-muted-foreground/70 disabled:opacity-60",
              page ? "text-base" : "text-sm",
            )}
            style={{ height: "auto" }}
            onInput={(e) => {
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
            }}
          />
          <button
            ref={sendButton}
            type="submit"
            disabled={!draft.trim() || busy || offline}
            aria-label={busy ? "Answering" : "Send"}
            className={cn(
              page ? "h-10 w-10 rounded-full" : "h-8 w-8 rounded-lg",
              "flex shrink-0 items-center justify-center bg-accent text-accent-foreground transition-[background-color,transform,opacity] hover:bg-accent-hover active:scale-95",
              busy ? "opacity-80" : "disabled:opacity-40",
            )}
          >
            <IconSwap active={busy} off={<ArrowUp className="h-4 w-4" />} on={<Spinner />} />
          </button>
        </div>
        <p className="mt-2 px-1 text-[11px] leading-snug text-muted-foreground">
          {status.data?.disclaimer ??
            "Stock-man is an educational assistant. Its answers come from this app's models and data and are probabilistic. Not financial advice."}
        </p>
      </form>
    </div>
  );
}

// Who the chat is with, and what he is doing right now.
function ChatHeader({ busy, offline }: { busy: boolean; offline: boolean }) {
  const state = offline ? "Offline" : busy ? "Typing…" : "Online";
  return (
    <header className="flex items-center gap-3 border-b border-border pb-3 sm:px-4">
      <span className="relative">
        <StockmanMark size="md" />
        <span
          aria-hidden
          className={cn(
            "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-background transition-colors duration-300",
            offline ? "bg-muted-foreground" : "bg-bullish",
          )}
        />
      </span>
      <div>
        <h1 className="font-bold leading-tight">Stock-man</h1>
        <p key={state} className="blur-in text-xs text-muted-foreground">
          {state}
        </p>
      </div>
    </header>
  );
}

// The sources he used, what he said, and any trade he drafted.
function Answer({ turn }: { turn: ChatTurn }) {
  const proposals = turn.tools.flatMap((t) =>
    isTradeProposal(t.result) ? [{ id: t.id, proposal: t.result }] : [],
  );
  const waiting = turn.streaming && turn.text === "" && !turn.error;

  return (
    <div className="space-y-2">
      {turn.tools.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pl-[2.375rem]">
          {turn.tools.map((call) => (
            <ToolCallChip key={call.id} call={call} />
          ))}
        </div>
      )}
      {(waiting || turn.text) && (
        <Bubble from="stockman" live={turn.streaming}>
          {waiting ? (
            <TypingDots />
          ) : (
            <>
              <Markdown text={turn.text} />
              {turn.streaming && <span className="stream-caret" aria-hidden />}
            </>
          )}
        </Bubble>
      )}
      <div className="space-y-2 pl-[2.375rem] empty:hidden">
        {proposals.map(({ id, proposal }) => (
          <TradeProposalCard key={id} proposal={proposal} />
        ))}
        {turn.grounding && turn.grounding.unmatched.length > 0 && (
          <p className="flex items-start gap-1.5 text-xs text-warning">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {turn.grounding.unmatched.length === 1
              ? "One figure"
              : `${turn.grounding.unmatched.length} figures`}{" "}
            here couldn&apos;t be traced to a tool result: {turn.grounding.unmatched.join(", ")}.
            Treat them with care.
          </p>
        )}
        {turn.error && (
          <p className="flex items-start gap-1.5 text-xs text-bearish" role="alert">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {turn.error}
          </p>
        )}
      </div>
    </div>
  );
}
