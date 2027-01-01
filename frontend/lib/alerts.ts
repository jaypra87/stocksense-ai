import { fmtCurrency, fmtNumber } from "@/lib/format";
import type { AlertType } from "@/types/alert";

/** How each rule reads between a ticker and its threshold. */
export const ALERT_PHRASES: Record<AlertType, string> = {
  price_above: "rises above",
  price_below: "falls below",
  pct_change_above: "moves more than",
  risk_above: "has a risk score over",
};

export const isPriceAlert = (type: AlertType) => type === "price_above" || type === "price_below";

export function fmtThreshold(type: AlertType, value: number, currency = "USD"): string {
  if (isPriceAlert(type)) return fmtCurrency(value, currency);
  const plain = fmtNumber(value, 2).replace(/\.?0+$/, "");
  return type === "pct_change_above" ? `${plain}% in a day` : plain;
}

/** Whether the rule holds at this value; mirrors _check in alert_service.py. */
export function isMet(type: AlertType, value: number, threshold: number): boolean {
  return type === "price_below" ? value < threshold : value > threshold;
}
