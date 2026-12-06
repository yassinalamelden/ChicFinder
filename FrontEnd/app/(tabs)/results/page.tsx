"use client";

/* eslint-disable @next/next/no-img-element -- query photo is a local data URL */

import { LayoutGroup, motion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, ViewTransition, useMemo, useState } from "react";
import { EASE_OUT, MORPH, RollingNumber } from "@/components/motion";
import { ChipRow, EmptyState, PageHeader, ProductCard, ProductGrid, Tag, btnPrimary, btnSecondary } from "@/components/ui";
import { recentsStore } from "@/lib/stores";
import { cn } from "@/lib/utils";
import type { CategoryGroup, MatchedProduct } from "@/types/api";

type Sort = "match" | "price-asc" | "price-desc";
const SORTS: { value: Sort; label: string }[] = [
  { value: "match", label: "Best match" },
  { value: "price-asc", label: "Price: low" },
  { value: "price-desc", label: "Price: high" },
];
const PAGE = 20;

function ResultsScreen() {
  const params = useSearchParams();
  const id = params.get("r");
  const recents = recentsStore.use();
  const scan = recents.find((r) => r.id === id) ?? (id ? undefined : recents[0]);

  const [filter, setFilter] = useState<CategoryGroup | "All">("All");
  const [sort, setSort] = useState<Sort>("match");
  const [shown, setShown] = useState(PAGE);
  // The grid cross-fades only after the person changes the filter or sort, never on load.
  const [touched, setTouched] = useState(false);

  const items = useMemo(() => {
    if (!scan) return [];
    let list: MatchedProduct[] = scan.result.results;
    if (filter !== "All") list = list.filter((p) => p.category === filter);
    if (sort !== "match") {
      const dir = sort === "price-asc" ? 1 : -1;
      list = [...list].sort((a, b) => ((a.price_egp ?? Infinity) - (b.price_egp ?? Infinity)) * dir);
    }
    return list;
  }, [scan, filter, sort]);

  if (!scan) {
    return (
      <>
        <PageHeader title="Matches" />
        <EmptyState
          title="No scan yet"
          body="Photograph an outfit and the closest pieces in stock show up here."
          action={
            <Link href="/scan" className={btnPrimary}>
              Scan an outfit
            </Link>
          }
        />
      </>
    );
  }

  const { result } = scan;
  const top = result.results[0];
  const counts = result.category_counts;
  const groups = Object.keys(counts) as CategoryGroup[];

  return (
    <>
      <PageHeader title="Matches" />

      {/* The moment: your photo, and how close the best piece in stock comes to it. */}
      <section className="flex gap-4 px-5 pb-5 pt-4">
        <ViewTransition name={`scan-${scan.id}`} share="morph">
          <img
            src={scan.thumb}
            alt="Your outfit"
            className="aspect-[3/4] w-[112px] flex-none rounded-[12px] border border-line object-cover"
          />
        </ViewTransition>
        {top ? (
          <Link
            href={`/product/${encodeURIComponent(top.id)}?m=${top.match}&r=${scan.id}`}
            className="flex min-w-0 flex-1 flex-col justify-end gap-1.5 pb-0.5"
          >
            <span className="text-[13px] text-muted">Closest match</span>
            <span className="font-display text-[76px] leading-[0.85] tracking-[-0.022em] tabular-nums">
              {top.match}%
            </span>
            <span className="line-clamp-2 text-[14px] leading-snug">
              {top.title}, <span className="text-muted">{top.brand}</span>
            </span>
          </Link>
        ) : (
          <p className="self-end text-[14px] text-muted">Nothing in the catalog came close to this photo.</p>
        )}
      </section>

      {result.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-5 pb-5" aria-label="Detected in your photo">
          {result.tags.map((t, i) => (
            <Tag key={i}>
              <span className="text-faint">{t.slot}</span>
              {t.label}
            </Tag>
          ))}
        </div>
      )}

      <ChipRow<CategoryGroup | "All">
        label="Category"
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setShown(PAGE);
          setTouched(true);
        }}
        options={[
          { value: "All", label: "All", count: result.results.length },
          ...groups.map((g) => ({ value: g, label: g, count: counts[g] })),
        ]}
      />

      <div className="flex h-12 items-center justify-between px-5 pt-2">
        <span className="text-[13px] text-muted">
          <RollingNumber value={items.length} /> {items.length === 1 ? "piece" : "pieces"}
        </span>
        <LayoutGroup id="sort">
          <div role="radiogroup" aria-label="Sort" className="-mr-2 flex">
            {SORTS.map((s) => {
              const on = sort === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setSort(s.value);
                    setTouched(true);
                  }}
                  className={cn("press relative h-11 px-2 text-[13px]", on ? "font-medium text-ink" : "text-muted")}
                >
                  {s.label}
                  {on && (
                    <motion.span
                      layoutId="sort-underline"
                      transition={MORPH}
                      className="absolute inset-x-2 bottom-2 h-px bg-ink"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      </div>

      <motion.div
        key={`${filter}-${sort}`}
        initial={touched ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className="px-5 pb-8 pt-2"
      >
        {items.length === 0 ? (
          <EmptyState title="Nothing in this category" body="Try another category, or All." />
        ) : (
          <>
            <ProductGrid>
              {items.slice(0, shown).map((p) => (
                <ProductCard key={p.id} product={p} scanId={scan.id} />
              ))}
            </ProductGrid>
            {shown < items.length && (
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className={`${btnSecondary} mx-auto mt-8`}>
                Show {Math.min(PAGE, items.length - shown)} more
              </button>
            )}
          </>
        )}
      </motion.div>
    </>
  );
}

export default function ResultsPage() {
  return (
    <Suspense>
      <ResultsScreen />
    </Suspense>
  );
}
