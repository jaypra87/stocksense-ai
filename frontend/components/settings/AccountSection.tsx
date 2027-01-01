"use client";

import { LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { SplitSection } from "@/components/shared/SplitSection";
import { Button } from "@/components/ui/Button";
import { Modal, type ModalHandle } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export function AccountSection() {
  const { user, logout } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const guest = user?.is_guest ?? true;

  return (
    <SplitSection
      id="account"
      title="Account"
      note={
        guest
          ? "Everything you do here is kept in this browser for 30 days."
          : "Your portfolio, watchlist and alerts follow you to every device."
      }
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-5">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xl font-bold uppercase text-accent">
          {user?.email?.[0] ?? <UserRound className="h-6 w-6" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl font-bold tracking-tight">{user?.email ?? "Guest"}</p>
          <p className="text-sm text-muted-foreground">
            {guest ? "Save an account to keep your work for good." : "Signed in"}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {guest ? (
            <>
              <Link
                href="/signup"
                className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-foreground transition-[background-color,transform] hover:bg-accent-hover active:scale-[0.98]"
              >
                Save account
              </Link>
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-semibold transition-[background-color,transform] hover:bg-muted active:scale-[0.98]"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => void logout()}>
                <LogOut className="h-4 w-4" aria-hidden /> Sign out
              </Button>
              <Button variant="destructive" onClick={() => setConfirming(true)}>
                Sign out everywhere
              </Button>
            </>
          )}
        </div>
      </div>
      {confirming && <ConfirmSignOut onClose={() => setConfirming(false)} />}
    </SplitSection>
  );
}

function ConfirmSignOut({ onClose }: { onClose: () => void }) {
  const { logoutEverywhere } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const modal = useRef<ModalHandle>(null);

  async function onConfirm() {
    setBusy(true);
    try {
      await logoutEverywhere(); // leaves for the dashboard
    } catch {
      toast("Couldn't sign out your other devices. Try again.", "error");
    }
  }

  return (
    <Modal ref={modal} onClose={onClose} labelledBy={titleId} className="sm:max-w-sm">
      <div className="px-6 pb-6 pt-4 text-center sm:pt-7">
        <h2 id={titleId} className="text-xl font-bold tracking-tight">
          Sign out everywhere?
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This ends every session, including this one, and disconnects any AI assistant you have
          linked. Nothing you saved is deleted.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => modal.current?.close()}>
            Stay signed in
          </Button>
          <Button variant="destructive" onClick={() => void onConfirm()} loading={busy}>
            Sign out
          </Button>
        </div>
      </div>
    </Modal>
  );
}
