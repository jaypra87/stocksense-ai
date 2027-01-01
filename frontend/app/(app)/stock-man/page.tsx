"use client";

import { useState } from "react";

import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { ChatSurface } from "@/components/stockman/ChatSurface";
import { ConversationList } from "@/components/stockman/ConversationList";
import { fmtCompact } from "@/lib/format";
import { useStockmanStatus } from "@/lib/hooks/useStockman";

// A messaging app in one screen: chats on the left, the open one beside them.
export default function StockmanPage() {
  const [current, setCurrent] = useState<string | null>(null);
  // Counts the chats opened by hand. Each gets a fresh ChatSurface, while a new
  // chat that only just received its id keeps the one it is in.
  const [opened, setOpened] = useState(0);

  function open(id: string | null) {
    setCurrent(id);
    setOpened((n) => n + 1);
  }

  return (
    // The height left under the header, less the page's own padding.
    <div className="flex h-[calc(100dvh-7rem)] min-h-[30rem] flex-col gap-4 lg:flex-row lg:gap-0">
      <aside className="flex shrink-0 flex-col gap-4 lg:w-64 lg:border-r lg:border-border lg:pr-5">
        <BackToDashboard className="hidden lg:inline-flex" />
        <ConversationList current={current} onSelect={open} />
        <Budget />
      </aside>
      <div key={opened} className="blur-in min-h-0 min-w-0 flex-1 lg:pl-2">
        <ChatSurface
          page
          conversationId={current}
          onCreated={setCurrent}
          autoFocus={opened > 0 && current === null}
          className="h-full"
        />
      </div>
    </div>
  );
}

function Budget() {
  const budget = useStockmanStatus().data?.budget;
  if (!budget || budget.limit <= 0) return null;
  const left = Math.max(0, 100 - (budget.used / budget.limit) * 100);

  return (
    <div
      className="hidden text-xs text-muted-foreground lg:block"
      title={`${fmtCompact(budget.used)} of ${fmtCompact(budget.limit)} tokens used`}
    >
      <p className="flex justify-between">
        Today&apos;s budget
        <span className="font-semibold tabular-nums text-foreground">
          {left > 0 && left < 1 ? "<1" : Math.floor(left)}% left
        </span>
      </p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-700"
          style={{ width: `${left}%` }}
        />
      </div>
    </div>
  );
}
