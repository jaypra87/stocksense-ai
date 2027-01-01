"use client";

import { Check, Copy, KeyRound } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { IconSwap } from "@/components/ui/IconSwap";
import { useToast } from "@/components/ui/Toast";
import { mcpTokenApi } from "@/lib/api/auth";
import { pulse } from "@/lib/motion";
import type { McpToken } from "@/types/auth";

// Lets another assistant use Stock-man's tools over MCP. The token is a
// session of its own: it shows up in the session list and "sign out
// everywhere" revokes it. It is shown once and never stored here.
export function ConnectAssistant() {
  const { toast } = useToast();
  const [token, setToken] = useState<McpToken | null>(null);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);

  const url = `${origin}${token?.url_path ?? "/mcp"}`;
  const command = token
    ? `claude mcp add --transport http stocksense ${url} --header "Authorization: Bearer ${token.token}"`
    : "";

  async function mint() {
    setBusy(true);
    try {
      setToken(await mcpTokenApi());
    } catch {
      toast("Couldn't create a token right now", "error");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <Button variant="secondary" onClick={() => void mint()} loading={busy}>
        {!busy && <KeyRound className="h-4 w-4" aria-hidden />} Create a connector token
      </Button>
    );
  }
  return (
    <div className="mask-drop space-y-4">
      <p className="text-sm">
        Copy your token now. <span className="font-semibold">It is only shown once.</span>
      </p>
      <Field label="Server URL" value={url} onCopy={() => toast("URL copied")} />
      <Field label="Bearer token" value={token.token} secret onCopy={() => toast("Token copied")} />
      <Field label="Claude Code" value={command} mono onCopy={() => toast("Command copied")} />
      <p className="text-xs text-muted-foreground">
        It works until {new Date(token.expires_at).toLocaleDateString()}, or until you sign out
        everywhere.
      </p>
    </div>
  );
}

function Field({
  label,
  value,
  secret = false,
  mono = false,
  onCopy,
}: {
  label: string;
  value: string;
  secret?: boolean;
  mono?: boolean;
  onCopy: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copy(button: HTMLElement) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      pulse(button, "bullish");
      onCopy();
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be blocked; the value is selectable below.
    }
  }

  return (
    <div>
      <div className="mb-1 text-xs font-medium text-muted-foreground">{label}</div>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5">
        <code
          className={`min-w-0 flex-1 truncate text-xs ${mono || secret ? "font-mono" : ""}`}
          title={secret ? undefined : value}
        >
          {secret ? `${value.slice(0, 12)}…${value.slice(-6)}` : value}
        </code>
        <button
          type="button"
          onClick={(e) => void copy(e.currentTarget)}
          aria-label={`Copy ${label.toLowerCase()}`}
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <IconSwap
            active={copied}
            off={<Copy className="h-4 w-4" />}
            on={<Check className="h-4 w-4 text-bullish" />}
          />
        </button>
      </div>
    </div>
  );
}
