import { StockmanMark } from "@/components/stockman/StockmanMark";
import { cn } from "@/lib/utils";

// One chat message: Stock-man on the left beside his face, the user on the
// right in blue.
export function Bubble({
  from,
  avatar = true,
  live,
  children,
  className,
}: {
  from: "user" | "stockman";
  /** Off for follow-up messages, which keep the space but not the face. */
  avatar?: boolean;
  live?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  if (from === "user") {
    return (
      <div className="flex justify-end pl-11">
        <div
          className={cn(
            "bubble-in origin-bottom-right whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-accent-foreground [overflow-wrap:anywhere]",
            className,
          )}
        >
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-end gap-2.5">
      {avatar ? <StockmanMark live={live} className="mb-1" /> : <span className="w-7 shrink-0" />}
      <div
        className={cn(
          "bubble-in min-w-0 origin-bottom-left rounded-2xl rounded-bl-md bg-muted px-4 py-2.5",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function TypingDots() {
  return (
    <span className="flex h-6 items-center gap-1" role="img" aria-label="Stock-man is typing">
      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" />
      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" />
      <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" />
    </span>
  );
}
