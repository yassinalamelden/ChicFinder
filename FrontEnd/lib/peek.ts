"use client";

import type { ProductSummary } from "@/types/api";

/**
 * The card a person just tapped, kept in memory so the product page can draw
 * its photo on the first frame. That lets the photo morph from the grid cell
 * instead of landing on a skeleton while the detail request is in flight.
 */
const peeks = new Map<string, ProductSummary>();

export const peekProduct = (p: ProductSummary) => peeks.set(p.id, p);
export const getPeek = (id: string) => peeks.get(id);
