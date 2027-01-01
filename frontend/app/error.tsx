"use client";

import Link from "next/link";

import { StatusPage, statusAction } from "@/components/shared/StatusPage";
import { pulse } from "@/lib/motion";

// Route-level error boundary: shows a friendly recovery UI instead of a blank
// screen and never surfaces internal error details to the user.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <StatusPage
      title="Something went wrong"
      headline="Flatlined"
      // Moves along normally, drops, and stays flat.
      line="M0 90 L45 70 L90 84 L140 48 L185 62 L230 30 L268 52 L300 168 L345 160 L600 160"
      actions={
        <>
          <button
            type="button"
            onClick={(e) => {
              pulse(e.currentTarget);
              reset();
            }}
            className={statusAction.primary}
          >
            Try again
          </button>
          <Link href="/dashboard" className={statusAction.secondary}>
            Open dashboard
          </Link>
        </>
      }
    >
      Something broke on our side, not yours. Nothing you saved is lost.
    </StatusPage>
  );
}
