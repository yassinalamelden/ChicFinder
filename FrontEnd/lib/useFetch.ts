"use client";

import { useEffect, useState } from "react";

/**
 * What each key returned last time, kept for the session. A screen people come
 * back to shows that at once and refreshes it quietly, instead of flashing a
 * skeleton on every visit.
 */
const cache = new Map<string, unknown>();

/**
 * Load async data keyed by `key`. Data from a previous key is never shown
 * for a new one (loading is derived, not set inside the effect).
 * Pass key = null to skip.
 */
export function useFetch<T>(key: string | null, fn: () => Promise<T>) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: string }>(() =>
    key !== null && cache.has(key) ? { key, data: cache.get(key) as T } : { key: null },
  );
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let alive = true;
    fn().then(
      (data) => {
        cache.set(key, data);
        if (alive) setState({ key, data });
      },
      (e: unknown) => {
        // A failed refresh keeps what's already on screen.
        if (alive && !cache.has(key)) setState({ key, error: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      alive = false;
    };
    // fn is intentionally not a dependency: `key` identifies the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);

  const cached = key !== null && state.key !== key && cache.has(key) ? (cache.get(key) as T) : undefined;
  const fresh = key !== null && state.key === key;
  return {
    data: fresh ? state.data : cached,
    error: fresh ? state.error : undefined,
    loading: key !== null && !fresh && cached === undefined,
    retry: () => {
      if (key !== null) cache.delete(key);
      setState({ key: null });
      setNonce((n) => n + 1);
    },
  };
}
