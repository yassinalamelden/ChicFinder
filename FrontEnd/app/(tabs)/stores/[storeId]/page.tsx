"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, BackIcon, SearchIcon } from "@/components/icons";
import { RollingNumber } from "@/components/motion";
import {
  ChipRow,
  EmptyState,
  ErrorNote,
  PageHeader,
  ProductCard,
  ProductGrid,
  ProductGridSkeleton,
  btnSecondary,
} from "@/components/ui";
import { getProducts, getStore } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import type { CategoryGroup, ProductSummary } from "@/types/api";

const PAGE = 24;

export default function StoreDetailPage() {
  const { storeId } = useParams<{ storeId: string }>();
  const { data: store } = useFetch(storeId, () => getStore(storeId));
  const [category, setCategory] = useState<CategoryGroup | "All">("All");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [items, setItems] = useState<ProductSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  // First page whenever the filters change. The old grid stays until the new one lands.
  useEffect(() => {
    const id = ++reqId.current;
    setError(null);
    getProducts({ store: storeId, category: category === "All" ? undefined : category, q: debounced, limit: PAGE })
      .then((page) => {
        if (id !== reqId.current) return; // a newer request superseded this one
        setItems(page.items);
        setTotal(page.total);
      })
      .catch((e: Error) => id === reqId.current && setError(e.message));
  }, [storeId, category, debounced]);

  const loadMore = async () => {
    if (!items) return;
    setLoadingMore(true);
    try {
      const page = await getProducts({
        store: storeId,
        category: category === "All" ? undefined : category,
        q: debounced,
        offset: items.length,
        limit: PAGE,
      });
      setItems((prev) => [...(prev ?? []), ...page.items]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const groups = store ? (store.categories.filter((c) => c !== "Other") as CategoryGroup[]) : [];

  return (
    <>
      <PageHeader
        title={store?.name ?? "Store"}
        large
        left={
          <Link href="/stores" aria-label="All stores" className="press -ml-3 flex h-11 w-11 items-center justify-center rounded-full">
            <BackIcon />
          </Link>
        }
      />

      <div className="flex flex-col gap-3 px-5 pb-4">
        {store && <p className="text-[15px] leading-relaxed text-muted">{store.description}</p>}
        {store?.website_url && (
          <a
            href={store.website_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-8 w-fit items-center gap-1 text-[14px] font-medium underline underline-offset-4"
          >
            {store.website_url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} <ArrowUpRight size={14} />
          </a>
        )}
        <label className="mt-1 flex h-12 items-center gap-2.5 rounded-[12px] bg-surf px-3.5 shadow-[inset_0_0_0_1px_var(--line)] transition-shadow duration-150 focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)]">
          <SearchIcon className="flex-none text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label={`Search ${store?.name ?? "this store"}`}
            className="h-full w-full bg-transparent text-base outline-none placeholder:text-faint"
          />
        </label>
      </div>

      {groups.length > 0 && (
        <ChipRow<CategoryGroup | "All">
          label="Category"
          value={category}
          onChange={setCategory}
          options={[{ value: "All", label: "All" }, ...groups.map((g) => ({ value: g, label: g }))]}
        />
      )}

      <div className="px-5 pb-8 pt-4">
        {error && <ErrorNote message={error} />}
        {!items ? (
          !error && <ProductGridSkeleton count={6} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No pieces"
            body={debounced ? `Nothing here matches “${debounced}”.` : "Nothing in this category yet."}
          />
        ) : (
          <>
            <p className="pb-3 text-[13px] text-muted">
              <RollingNumber value={total} /> pieces
            </p>
            <ProductGrid>
              {items.map((p) => (
                <ProductCard key={p.id} product={p} showStore={false} />
              ))}
            </ProductGrid>
            {items.length < total && (
              <button type="button" onClick={loadMore} disabled={loadingMore} className={`${btnSecondary} mx-auto mt-8`}>
                {loadingMore ? "Loading…" : `Show ${Math.min(PAGE, total - items.length)} more`}
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
