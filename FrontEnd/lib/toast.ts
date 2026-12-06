"use client";

import { useSyncExternalStore } from "react";

/**
 * One toast at a time. Used for actions people can take back (clearing history,
 * clearing saved items): they happen at once and offer Undo for 5 s, instead of
 * a confirm() people click through by habit.
 */
export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let remaining = 0;
let startedAt = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const DURATION = 5000;

function schedule(ms: number) {
  clearTimeout(timer);
  remaining = ms;
  startedAt = Date.now();
  timer = setTimeout(dismissToast, ms);
}

export function showToast(message: string, action?: Toast["action"]) {
  current = { id: Date.now(), message, action };
  schedule(DURATION);
  emit();
}

export function dismissToast() {
  clearTimeout(timer);
  current = null;
  emit();
}

// The timer pauses while the tab is hidden, so Undo is never missed.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!current) return;
    if (document.hidden) {
      clearTimeout(timer);
      remaining -= Date.now() - startedAt;
    } else {
      schedule(Math.max(remaining, 1500));
    }
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useToast = () => useSyncExternalStore(subscribe, () => current, () => null);
