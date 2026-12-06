/** Shapes returned by the FastAPI catalog/match endpoints (api/routes/catalog.py). */

export type CategoryGroup =
  | "Tops"
  | "Bottoms"
  | "Dresses"
  | "Outerwear"
  | "Sets"
  | "Shoes"
  | "Accessories"
  | "Other";

export interface ProductSummary {
  id: string;
  title: string;
  brand: string;
  store_id: string;
  category: CategoryGroup;
  subcategory?: string | null;
  gender?: string | null;
  price_egp?: number | null;
  product_url?: string | null;
  image_url?: string | null;
}

export interface MatchedProduct extends ProductSummary {
  score: number;
  /** cosine similarity × 100, clamped to 0–99 */
  match: number;
}

export interface DetectedTag {
  slot: "top" | "bottom" | "outer" | "dress" | "shoes" | "bag" | "set" | "colour" | "style";
  label: string;
  score: number;
}

export interface MatchResponse {
  results: MatchedProduct[];
  tags: DetectedTag[];
  category_counts: Partial<Record<CategoryGroup, number>>;
  processing_time_ms: number;
  engine: string;
  index_size: number;
}

export interface Store {
  id: string;
  name: string;
  description: string;
  website_url?: string | null;
  product_count: number;
  categories: CategoryGroup[];
  category_counts: Partial<Record<CategoryGroup, number>>;
  cover_images: string[];
}

export interface ProductDetail extends ProductSummary {
  raw_category: string;
  images: string[];
  store?: Store | null;
  similar: MatchedProduct[];
}

export interface FeedResponse {
  items: ProductSummary[];
  product_count: number;
  store_count: number;
}

export interface ProductPage {
  items: ProductSummary[];
  total: number;
  offset: number;
  limit: number;
}
