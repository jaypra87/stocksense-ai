"use client";

import { Bell, Mail } from "lucide-react";
import Link from "next/link";

import { AccountSection } from "@/components/settings/AccountSection";
import { ConnectAssistant } from "@/components/settings/ConnectAssistant";
import { RangePicker } from "@/components/settings/RangePicker";
import { SplitSection } from "@/components/shared/SplitSection";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";

export default function SettingsPage() {
  return (
    <div>
      <div className="space-y-8 pb-12">
        <BackToDashboard />
        <Reveal group>
          <h1 className="text-lg font-medium text-muted-foreground">
            <Words text="Settings" />
          </h1>
          <p className="mt-1 text-4xl font-bold tracking-tight sm:text-6xl">
            <MaskLine i={2}>Make it yours</MaskLine>
          </p>
        </Reveal>
      </div>

      <AccountSection />

      <SplitSection id="appearance" title="Appearance" note="How StockSense looks on this device.">
        <ThemePicker />
      </SplitSection>

      <SplitSection
        id="range"
        title="Default chart range"
        note="The period charts open on. You can still change it on any chart. Kept on this device."
      >
        <RangePicker />
      </SplitSection>

      <SplitSection
        id="assistant"
        title="Connect an AI assistant"
        note="Claude Desktop, Claude Code or any MCP client can use the tools Stock-man uses. They can draft a paper trade but never place one."
      >
        <ConnectAssistant />
      </SplitSection>

      <SplitSection
        id="delivery"
        title="Alert delivery"
        note="Where you hear about it when an alert fires."
      >
        <ul className="divide-y divide-border">
          <li className="flex items-center gap-3 pb-4">
            <Bell className="h-5 w-5 text-accent" aria-hidden />
            <span className="flex-1 font-semibold">In the app</span>
            <Link
              href="/alerts"
              className="text-sm font-semibold text-accent underline-offset-4 hover:underline"
            >
              See alerts
            </Link>
          </li>
          <li className="flex items-center gap-3 pt-4 text-muted-foreground">
            <Mail className="h-5 w-5" aria-hidden />
            <span className="flex-1 font-semibold">Email</span>
            <span className="text-sm">Planned</span>
          </li>
        </ul>
      </SplitSection>
    </div>
  );
}
