import type { Metadata } from "next";

import { AccountHeader } from "@/components/dashboard/AccountHeader";
import { MarketNews } from "@/components/dashboard/MarketNews";
import { MarketStage } from "@/components/dashboard/MarketStage";
import { DigestCard } from "@/components/stockman/DigestCard";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-12 pt-4">
      <AccountHeader />
      <MarketStage />
      {/* The digest is absent when Stock-man is offline; the news then takes
          the full width (see `only:` in MarketNews). */}
      <div className="grid gap-x-12 gap-y-12 border-t border-border pt-10 lg:grid-cols-12">
        <DigestCard />
        <MarketNews />
      </div>
    </div>
  );
}
