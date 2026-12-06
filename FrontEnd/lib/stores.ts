"use client";

/**
 * Tiny persisted client stores (localStorage + useSyncExternalStore).
 * Saved items, recent scans and a search counter live on the device; there
 * is no user-data backend yet.
 */

import { useSyncExternalStore } from "react";
import type { MatchResponse, ProductSummary } from "@/types/api";

function createLocalStore<T>(key: string, initial: T) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();

  const read = (): T => {
    if (cache !== undefined) return cache;
    if (typeof window === "undefined") return initial;
    try {
      const raw = localStorage.getItem(key);
      cache = raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      cache = initial;
    }
    return cache;
  };

  const write = (next: T) => {
    cache = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* quota: keep in memory for this session */
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        cache = undefined;
        l();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };

  return {
    get: read,
    set: (updater: T | ((prev: T) => T)) =>
      write(typeof updater === "function" ? (updater as (p: T) => T)(read()) : updater),
    use: (): T => useSyncExternalStore(subscribe, read, () => initial),
  };
}

// --------------------------------------------------------------------------- saved

export type SavedItem = ProductSummary & { savedAt: number };
export const savedStore = createLocalStore<SavedItem[]>("cf-saved", []);

export function toggleSaved(p: ProductSummary) {
  savedStore.set((prev) =>
    prev.some((s) => s.id === p.id)
      ? prev.filter((s) => s.id !== p.id)
      : [
          {
            id: p.id,
            title: p.title,
            brand: p.brand,
            store_id: p.store_id,
            category: p.category,
            subcategory: p.subcategory,
            price_egp: p.price_egp,
            product_url: p.product_url,
            image_url: p.image_url,
            savedAt: Date.now(),
          },
          ...prev,
        ],
  );
}

export function useIsSaved(id: string | undefined) {
  return savedStore.use().some((s) => s.id === id);
}

// --------------------------------------------------------------------------- recents

export interface RecentScan {
  id: string;
  createdAt: number;
  thumb: string; // small JPEG data URL of the query photo
  result: MatchResponse;
}

const MAX_RECENTS = 8;
export const recentsStore = createLocalStore<RecentScan[]>("cf-recents", []);
export const searchCountStore = createLocalStore<number>("cf-search-count", 0);

export function addRecent(scan: RecentScan) {
  // Trim each stored result so history stays well under localStorage quotas.
  const slim: RecentScan = { ...scan, result: { ...scan.result, results: scan.result.results.slice(0, 60) } };
  recentsStore.set((prev) => [slim, ...prev.filter((r) => r.id !== scan.id)].slice(0, MAX_RECENTS));
  searchCountStore.set((n) => n + 1);
}

export function getRecent(id: string) {
  return recentsStore.get().find((r) => r.id === id);
}

// --------------------------------------------------------------------------- photo handoff

/** In-memory handoff of a picked photo from Home → Scan (Blobs can't go in the URL). */
let pendingPhoto: Blob | null = null;
export const setPendingPhoto = (b: Blob | null) => {
  pendingPhoto = b;
};
export const takePendingPhoto = () => {
  const b = pendingPhoto;
  pendingPhoto = null;
  return b;
};
