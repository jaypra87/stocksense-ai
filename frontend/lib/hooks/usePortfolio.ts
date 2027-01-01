"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getPortfolio,
  getPortfolioHistory,
  getTrades,
  placeTrade,
  resetPortfolio,
} from "@/lib/api/portfolio";

const PORTFOLIO_KEY = ["portfolio"];
const TRADES_KEY = ["portfolio", "trades"];
const HISTORY_KEY = ["portfolio", "history"];

export function usePortfolio() {
  return useQuery({
    queryKey: PORTFOLIO_KEY,
    queryFn: getPortfolio,
    refetchInterval: 30 * 1000, // positions are marked at the live quote, same cadence as useQuote
  });
}

export function usePortfolioHistory() {
  return useQuery({
    queryKey: HISTORY_KEY,
    queryFn: getPortfolioHistory,
    staleTime: 5 * 60 * 1000, // past closes do not move; a trade invalidates this
  });
}

export function useTrades(limit = 50) {
  return useQuery({ queryKey: [...TRADES_KEY, limit], queryFn: () => getTrades(limit) });
}

export function usePortfolioMutations() {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: PORTFOLIO_KEY });
  };
  const trade = useMutation({ mutationFn: placeTrade, onSuccess: refresh });
  const reset = useMutation({
    mutationFn: resetPortfolio,
    onSuccess: (data) => {
      qc.setQueryData(PORTFOLIO_KEY, data);
      void qc.invalidateQueries({ queryKey: TRADES_KEY });
      void qc.invalidateQueries({ queryKey: HISTORY_KEY });
    },
  });
  return { trade, reset };
}
