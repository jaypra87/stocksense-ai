export type AlertType = "price_above" | "price_below" | "pct_change_above" | "risk_above";

export interface Alert {
  id: string;
  ticker: string;
  alert_type: AlertType;
  threshold: number;
  active: boolean;
  last_triggered_at: string | null;
  created_at: string | null;
}

export interface AlertEvent {
  id: string;
  alert_id: string;
  ticker: string;
  alert_type: string;
  triggered_at: string | null;
  payload: { value?: number; threshold?: number; message?: string };
}
