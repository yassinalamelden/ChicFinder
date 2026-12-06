"use client";

/* eslint-disable @next/next/no-img-element -- recent-scan thumbnails are local data URLs */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ViewTransition, useRef } from "react";
import {
  EmptyState,
  ErrorNote,
  MatchTag,
  PageHeader,
  ProductCard,
  ProductGrid,
  ProductGridSkeleton,
  SectionLabel,
  btnPrimary,
  btnSecondary,
} from "@/components/ui";
import { getFeed } from "@/lib/api";
import { recentsStore, setPendingPhoto } from "@/lib/stores";
import { showToast } from "@/lib/toast";
import { useFetch } from "@/lib/useFetch";

function timeAgo(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return "Just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "Yesterday" : `${d} days ago`;
}

export default function HomePage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const recents = recentsStore.use();
  const { data: feed, error, retry } = useFetch("feed", () => getFeed(12));

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingPhoto(file);
    router.push("/scan?upload=1");
  };

  const clearRecents = () => {
    const before = recentsStore.get();
    recentsStore.set([]);
    showToast(`Cleared ${before.length} ${before.length === 1 ? "search" : "searches"}`, {
      label: "Undo",
      run: () => recentsStore.set(before),
    });
  };

  return (
    <>
      <PageHeader title="ChicFinder" wordmark />

      <section className="flex flex-col gap-4 px-5 pb-8 pt-6">
        <h1 className="font-display text-[42px] uppercase leading-[0.98] tracking-[-0.01em]">
          Photograph an outfit, see who sells it in Egypt
        </h1>
        <p className="text-[15px] leading-[1.5] text-muted">
          {feed
            ? `${feed.product_count.toLocaleString()} pieces from ${feed.store_count} stores, ranked by how close they are to your photo.`
            : "Pieces from Egyptian stores, ranked by how close they are to your photo."}
        </p>
        <div className="flex gap-3 pt-1">
          <Link href="/scan" className={`${btnPrimary} flex-1`}>
            Take a photo
          </Link>
          <button type="button" onClick={() => fileRef.current?.click()} className={`${btnSecondary} flex-1`}>
            Upload
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPick} />
        </div>
      </section>

      <SectionLabel
        action={
          recents.length > 0 ? (
            <button type="button" onClick={clearRecents} className="press -mr-3 h-11 rounded-full px-3 text-[14px] text-muted">
              Clear
            </button>
          ) : undefined
        }
      >
        Recent searches
      </SectionLabel>
      {recents.length > 0 ? (
        <div className="no-scrollbar flex gap-3 overflow-x-auto px-5 pb-8 pt-1">
          {recents.map((r) => {
            const top = r.result.results[0]?.match;
            return (
              <Link key={r.id} href={`/results?r=${r.id}`} className="group flex w-[104px] flex-none flex-col gap-2">
                <div className="relative transition-[scale] duration-150 ease-[var(--ease-out)] group-active:scale-[0.97]">
                  <ViewTransition name={`scan-${r.id}`} share="morph">
                    <img
                      src={r.thumb}
                      alt="Your scanned outfit"
                      className="aspect-[3/4] w-full rounded-[10px] border border-line object-cover"
                    />
                  </ViewTransition>
                  {top !== undefined && (
                    <span className="absolute bottom-1.5 left-1.5">
                      <MatchTag value={top} />
                    </span>
                  )}
                </div>
                <span className="text-[12px] text-muted">{timeAgo(r.createdAt)}</span>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="px-5 pb-8 text-[14px] text-muted">Your scans show up here, so you can go back to the matches.</p>
      )}

      <SectionLabel>New at partner stores</SectionLabel>
      <div className="px-5 pb-8 pt-1">
        {error ? (
          <ErrorNote message={error} onRetry={retry} />
        ) : !feed ? (
          <ProductGridSkeleton count={4} />
        ) : feed.items.length === 0 ? (
          <EmptyState title="No products yet" body="The catalog is empty. Build the FAISS index, then reload." />
        ) : (
          <ProductGrid>
            {feed.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </ProductGrid>
        )}
      </div>
    </>
  );
}
