"use client";

import { AlertBuilder } from "@/components/alerts/AlertBuilder";
import { AlertRow } from "@/components/alerts/AlertRow";
import { AlertTimeline } from "@/components/alerts/AlertTimeline";
import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAlertEvents, useAlerts } from "@/lib/hooks/useAlerts";
import { useFlip } from "@/lib/hooks/useFlip";

export default function AlertsPage() {
  const alerts = useAlerts();
  const events = useAlertEvents();
  const items = alerts.data ?? [];
  const list = useFlip<HTMLUListElement>(items.map((a) => a.id).join());

  const active = items.filter((a) => a.active).length;
  const headline = alerts.isLoading ? "…" : active > 0 ? `${active} on watch` : "All quiet";

  return (
    <div className="space-y-12">
      <div className="space-y-8">
        <BackToDashboard />
        <Reveal group>
          <h1 className="text-lg font-medium text-muted-foreground">
            <Words text="Alerts" />
          </h1>
          <p className="mt-1 text-4xl font-bold tracking-tight sm:text-6xl">
            <MaskLine key={headline} i={2}>
              {headline}
            </MaskLine>
          </p>
          <p
            className="reveal-item mt-3 text-sm text-muted-foreground"
            style={{ "--i": 4 } as React.CSSProperties}
          >
            Rules are checked on a schedule, and what they catch is listed here.
          </p>
        </Reveal>
      </div>

      <Reveal className="relative z-10">
        <AlertBuilder />
      </Reveal>

      <div className="grid gap-x-12 gap-y-10 border-t border-border pt-10 lg:grid-cols-12">
        <section aria-labelledby="alerts-heading" className="min-w-0 lg:col-span-7">
          <h2 id="alerts-heading" className="text-lg font-semibold">
            Your alerts
          </h2>
          {alerts.isLoading ? (
            <Skeleton className="mt-4 h-40 w-full" />
          ) : alerts.isError ? (
            <p className="mt-3 text-sm text-muted-foreground">Couldn&apos;t load your alerts.</p>
          ) : items.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              None yet. Set one above and it will show here with how close it is to firing.
            </p>
          ) : (
            <ul ref={list} className="relative mt-2 divide-y divide-border">
              {items.map((a, i) => (
                <li key={a.id} data-flip={a.id}>
                  <Reveal delay={Math.min(i, 6) * 60}>
                    <AlertRow alert={a} />
                  </Reveal>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="fired-heading" className="min-w-0 lg:col-span-5">
          <h2 id="fired-heading" className="text-lg font-semibold">
            Fired
          </h2>
          {events.isLoading ? (
            <Skeleton className="mt-4 h-40 w-full" />
          ) : events.isError ? (
            <p className="mt-3 text-sm text-muted-foreground">Couldn&apos;t load the history.</p>
          ) : !events.data?.length ? (
            <p className="mt-3 text-sm text-muted-foreground">Nothing has fired yet.</p>
          ) : (
            <AlertTimeline events={events.data} />
          )}
        </section>
      </div>
    </div>
  );
}
