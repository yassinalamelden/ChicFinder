/**
 * API client for the ChicFinder backend.
 *
 * Requests go to same-origin /api/v1/* which next.config.ts rewrites to the
 * FastAPI server, so this works unchanged on localhost, a LAN phone, or an
 * emulator. Override with NEXT_PUBLIC_API_URL to call a backend directly.
 */

import { auth } from "@/lib/firebase";
import type {
  FeedResponse,
  MatchResponse,
  ProductDetail,
  ProductPage,
  Store,
} from "@/types/api";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit & { authed?: boolean }): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.authed) {
    const user = auth.currentUser;
    if (!user) throw new ApiError("Please sign in again.", 401);
    headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("Can't reach ChicFinder. Is the API running on port 8000?", 0);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = typeof body?.detail === "string" ? body.detail : null;
    const fallback =
      res.status >= 500 && res.status < 600
        ? "The server hit a problem. Check the API terminal."
        : `Request failed (${res.status}).`;
    throw new ApiError(detail ?? fallback, res.status);
  }
  return res.json() as Promise<T>;
}

/** Absolute URL for a catalog image, optionally as a cached thumbnail. */
export function imageUrl(path: string | null | undefined, width?: 240 | 480 | 800): string | undefined {
  if (!path) return undefined;
  const url = path.startsWith("http") ? path : `${BASE}${path}`;
  return width ? `${url}?w=${width}` : url;
}

export function matchOutfit(photo: Blob, signal?: AbortSignal): Promise<MatchResponse> {
  const form = new FormData();
  form.append("file", photo, "outfit.jpg");
  return request<MatchResponse>("/api/v1/match", { method: "POST", body: form, authed: true, signal });
}

export function getFeed(limit = 12): Promise<FeedResponse> {
  return request<FeedResponse>(`/api/v1/catalog/feed?limit=${limit}`);
}

export function getStores(): Promise<Store[]> {
  return request<Store[]>("/api/v1/catalog/stores");
}

export function getStore(id: string): Promise<Store> {
  return request<Store>(`/api/v1/catalog/stores/${encodeURIComponent(id)}`);
}

export function getProducts(params: {
  store?: string;
  category?: string;
  q?: string;
  offset?: number;
  limit?: number;
}): Promise<ProductPage> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && v !== null) qs.set(k, String(v));
  }
  return request<ProductPage>(`/api/v1/catalog/products?${qs}`);
}

export function getProduct(id: string): Promise<ProductDetail> {
  return request<ProductDetail>(`/api/v1/catalog/products/${encodeURIComponent(id)}`);
}
