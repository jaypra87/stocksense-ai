"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Reveal } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useFlip } from "@/lib/hooks/useFlip";
import { useRubberBand } from "@/lib/hooks/useRubberBand";
import { useConversationMutations, useConversations } from "@/lib/hooks/useStockman";
import { cn } from "@/lib/utils";
import type { ConversationSummary } from "@/types/stockman";

const EXIT_MS = 300; // .row-exit

// Past chats: a column beside the thread on large screens, and a sideways
// strip above it on small ones, like the stock list on the dashboard.
export function ConversationList({
  current,
  onSelect,
}: {
  current: string | null;
  /** null starts a new conversation. */
  onSelect: (id: string | null) => void;
}) {
  const { data, isLoading, isError } = useConversations();
  const strip = useRubberBand<HTMLDivElement>();
  const list = useFlip<HTMLUListElement>((data ?? []).map((c) => c.id).join());

  return (
    <section
      aria-label="Chats"
      // On a phone an empty list is not worth the room.
      className={cn(
        "flex min-h-0 gap-2 lg:flex-1 lg:flex-col lg:gap-3",
        !isLoading && !isError && !data?.length && "hidden lg:flex",
      )}
    >
      <Button
        variant="secondary"
        onClick={() => onSelect(null)}
        aria-label="New chat"
        className="h-auto shrink-0 rounded-xl px-3 lg:h-10"
      >
        <Plus className="h-4 w-4" aria-hidden />
        <span className="hidden lg:inline">New chat</span>
      </Button>
      {isLoading ? (
        <Skeleton className="h-14 w-full" />
      ) : !data?.length ? (
        <p className="px-1 text-sm text-muted-foreground">
          {isError ? "Couldn't load your chats." : "Your chats will be kept here."}
        </p>
      ) : (
        <div
          ref={strip}
          className="min-w-0 flex-1 overflow-x-auto overscroll-x-none [scrollbar-width:none] lg:overflow-y-auto lg:overflow-x-hidden [&::-webkit-scrollbar]:hidden"
        >
          <ul ref={list} className="relative flex w-max gap-2 lg:w-auto lg:flex-col lg:gap-1">
            {data.map((c, i) => (
              <li key={c.id} data-flip={c.id} className="w-60 shrink-0 lg:w-auto">
                <Reveal delay={Math.min(i, 8) * 40}>
                  <Row
                    conversation={c}
                    selected={c.id === current}
                    onSelect={() => onSelect(c.id)}
                    onDeleted={() => c.id === current && onSelect(null)}
                  />
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Row({
  conversation: { id, title, updated_at },
  selected,
  onSelect,
  onDeleted,
}: {
  conversation: ConversationSummary;
  selected: boolean;
  onSelect: () => void;
  onDeleted: () => void;
}) {
  const { remove } = useConversationMutations();
  const { toast } = useToast();
  const [leaving, setLeaving] = useState(false);

  function onDelete() {
    setLeaving(true);
    window.setTimeout(async () => {
      try {
        await remove.mutateAsync(id);
        onDeleted();
        toast("Chat deleted");
      } catch {
        setLeaving(false);
        toast("Couldn't delete the chat", "error");
      }
    }, EXIT_MS);
  }

  return (
    <div data-leaving={leaving || undefined} className="row-exit">
      <div
        className={cn(
          "group flex items-center rounded-xl border pr-1.5 transition-[background-color,border-color] duration-300",
          selected
            ? "border-accent/40 bg-accent/10"
            : "border-border hover:bg-muted/60 lg:border-transparent",
        )}
      >
        <button
          type="button"
          onClick={onSelect}
          aria-current={selected ? "true" : undefined}
          className="min-w-0 flex-1 rounded-xl py-2.5 pl-3 text-left"
        >
          <span className="block truncate text-sm font-semibold">{title}</span>
          {updated_at && (
            <span className="block text-xs text-muted-foreground">{when(updated_at)}</span>
          )}
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={leaving}
          aria-label={`Delete “${title}”`}
          className="rounded-full p-2 text-muted-foreground transition-[color,background-color,opacity] hover:bg-bearish/10 hover:text-bearish focus-visible:opacity-100 group-hover:opacity-100 lg:opacity-0"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** "3:42 PM" for today, "Dec 30" before that. */
function when(iso: string): string {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
