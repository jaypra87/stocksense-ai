import type { Candle, Quote, Range } from "@/types/stock";

export interface Move {
  baseline: number;
  amount: number;
  percent: number;
}

/** What a range is measured from: the last close for a day, its first point for
 *  anything longer. */
export function baselineOf(
  candles: Candle[] | undefined,
  quote: Quote | undefined,
  range: Range,
): number | null {
  return (range === "1d" ? quote?.previous_close : null) ?? candles?.[0]?.close ?? null;
}

/** How far a price is from a baseline; null while either is unknown. */
export function moveFrom(baseline: number | null, price: number | undefined): Move | null {
  if (!baseline || price == null) return null;
  const amount = price - baseline;
  return { baseline, amount, percent: (amount / baseline) * 100 };
}

/** At most `max` values, evenly spread and keeping both ends. */
export function thin(values: number[], max: number): number[] {
  if (values.length <= max) return values;
  return Array.from(
    { length: max },
    (_, i) => values[Math.round((i * (values.length - 1)) / (max - 1))],
  );
}

/** When a point on a chart was, as precisely as its range needs. */
export function scrubLabel(at: string, range: Range): string {
  const date = new Date(at);
  const intraday = range === "1d" || range === "5d";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    ...(intraday ? { hour: "numeric", minute: "2-digit" } : { year: "numeric" }),
  });
}

/** Why a chart has nothing to draw. */
export function emptyRangeMessage(range: Range): string {
  // Empty from New Year until the first trading day.
  return range === "ytd" && new Date().getUTCMonth() === 0
    ? "No prices for this year yet. They start with the first trading day."
    : "No price history for this range right now.";
}
