"use client";

import { useSyncExternalStore } from "react";

import { RANGES, type Range } from "@/types/stock";

const KEY = "stocksense_default_range";
const listeners = new Set<() => void>();

function read(): Range | null {
  const saved = window.localStorage.getItem(KEY);
  return RANGES.find((r) => r === saved) ?? null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // changed in another tab
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The range charts open on, kept on this device; null lets each page choose. */
export function useDefaultRange() {
  const range = useSyncExternalStore(subscribe, read, () => null);

  function setRange(next: Range | null) {
    if (next) window.localStorage.setItem(KEY, next);
    else window.localStorage.removeItem(KEY);
    listeners.forEach((l) => l());
  }

  return [range, setRange] as const;
}
