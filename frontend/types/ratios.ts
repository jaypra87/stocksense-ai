// Mirrors backend/app/schemas/ratios.py

export type Verdict = "bullish" | "neutral" | "bearish";

export interface Ratio {
  key: string;
  label: string;
  description: string;
  unit: "multiple" | "percent";
  value: number | null;
  verdict: Verdict | null; // null when the ratio is unavailable
  percentile: number | null; // share of peers beaten, higher is better
  peer_median: number | null;
  reason: string;
}

export interface RatioGroup {
  key: string;
  label: string;
  score: number | null;
  verdict: Verdict | null;
  ratios: Ratio[];
}

export interface Ratios {
  ticker: string;
  available: boolean;
  message: string | null;
  overall: Verdict | null;
  score: number | null;
  counts: Record<Verdict, number>;
  groups: RatioGroup[];
  peer_group: string | null;
  peer_count: number | null;
  peers_as_of: string | null;
  statements_as_of: string | null;
  note: string;
}
