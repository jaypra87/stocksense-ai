import Link from "next/link";

import { StatusPage, statusAction } from "@/components/shared/StatusPage";

export default function NotFound() {
  return (
    <StatusPage
      title="Page not found"
      headline="Off the chart"
      // Climbs steadily, then leaves through the top.
      line="M0 168 L50 150 L95 160 L150 128 L200 138 L255 104 L305 116 L365 78 L415 90 L470 52 L515 62 L596 -58"
      actions={
        <>
          <Link href="/dashboard" className={statusAction.primary}>
            Open dashboard
          </Link>
          <Link href="/" className={statusAction.secondary}>
            Back to home
          </Link>
        </>
      }
    >
      This page doesn&apos;t exist, or it has moved.
    </StatusPage>
  );
}
