"use client";

import { RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Modal, type ModalHandle } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePortfolioMutations } from "@/lib/hooks/usePortfolio";

// Starting over is rare and cannot be undone, so it sits at the foot of the
// page and asks once more before doing anything.
export function ResetPortfolio() {
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset portfolio
      </Button>
      {confirming && <ConfirmReset onClose={() => setConfirming(false)} />}
    </>
  );
}

function ConfirmReset({ onClose }: { onClose: () => void }) {
  const { reset } = usePortfolioMutations();
  const { toast } = useToast();
  const titleId = useId();
  const modal = useRef<ModalHandle>(null);

  function onReset() {
    reset.mutate(undefined, {
      onSuccess: () => {
        toast("Portfolio reset to $100,000");
        modal.current?.close();
      },
    });
  }

  return (
    <Modal ref={modal} onClose={onClose} labelledBy={titleId} className="sm:max-w-sm">
      <div className="px-6 pb-6 pt-4 text-center sm:pt-7">
        <h2 id={titleId} className="text-xl font-bold tracking-tight">
          Start over?
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This clears every position and trade and puts you back at $100,000. It can&apos;t be
          undone.
        </p>
        {reset.isError && (
          <p role="alert" className="mt-3 text-sm text-bearish">
            Couldn&apos;t reset the portfolio. Try again.
          </p>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => modal.current?.close()}>
            Keep it
          </Button>
          <Button variant="destructive" onClick={onReset} loading={reset.isPending}>
            Yes, reset
          </Button>
        </div>
      </div>
    </Modal>
  );
}
