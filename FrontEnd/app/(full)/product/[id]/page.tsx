"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, ViewTransition, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, BackIcon, BookmarkIcon } from "@/components/icons";
import { IconSwap, MORPH } from "@/components/motion";
import {
  ErrorNote,
  MatchTag,
  ProductCard,
  ProductImage,
  SectionLabel,
  Tag,
  btnPrimary,
  photoName,
} from "@/components/ui";
import { getProduct } from "@/lib/api";
import { formatEgp } from "@/lib/image";
import { getPeek } from "@/lib/peek";
import { recentsStore, toggleSaved, useIsSaved } from "@/lib/stores";
import { useFetch } from "@/lib/useFetch";
import { cn } from "@/lib/utils";

function Gallery({ id, images, title }: { id: string; images: string[]; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const el = ref.current;
    if (el) setActive(Math.round(el.scrollLeft / el.clientWidth));
  };
  const list = images.length ? images : [""];
  return (
    <div className="relative aspect-[4/5] w-full">
      <div ref={ref} onScroll={onScroll} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto">
        {list.map((src, i) => {
          const img = (
            <ProductImage
              key={src || i}
              src={src || null}
              alt={`${title}, photo ${i + 1}`}
              width={i === 0 ? 480 : 800}
              eager={i === 0}
              label={title}
              className="h-full w-full flex-none snap-center"
            />
          );
          // The first photo is the same object as the card you tapped.
          return i === 0 ? (
            <ViewTransition key={src || i} name={photoName(id)} share="morph">
              {img}
            </ViewTransition>
          ) : (
            img
          );
        })}
      </div>
      {list.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-1.5" aria-hidden>
          {list.map((_, i) => (
            <span
              key={i}
              className={cn(
                "block size-1.5 rounded-full transition-colors duration-150",
                i === active ? "bg-primary" : "bg-dot-off",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Your scan photo, pinned over the gallery when you arrived from a match, so
 * you can hold the piece against what you photographed. Tap to enlarge it.
 */
function PinnedScan({ thumb }: { thumb: string }) {
  const [big, setBig] = useState(false);
  return (
    <motion.button
      type="button"
      layout
      transition={MORPH}
      onClick={() => setBig((b) => !b)}
      aria-pressed={big}
      aria-label={big ? "Shrink your photo" : "Compare with your photo"}
      className={cn("liquid-glass absolute left-4 z-10 flex flex-col p-[3px]", big ? "bottom-4 w-[46%]" : "bottom-4 w-[76px]")}
      style={{ borderRadius: 12, "--side": "76px" } as React.CSSProperties}
    >
      <motion.img
        layout
        transition={MORPH}
        src={thumb}
        alt=""
        className="aspect-[3/4] w-full object-cover"
        style={{ borderRadius: 9 }}
      />
      <motion.span layout="position" transition={MORPH} className="whitespace-nowrap px-1 pb-0.5 pt-1 text-left text-[11px] font-medium">
        Your photo
      </motion.span>
    </motion.button>
  );
}

const glassButton =
  "liquid-glass press mt-1 flex h-11 w-11 items-center justify-center rounded-full text-ink";

function ProductScreen() {
  const { id } = useParams<{ id: string }>();
  const productId = decodeURIComponent(id);
  const search = useSearchParams();
  const match = search.get("m");
  const scanId = search.get("r");
  const router = useRouter();
  const { data, error, retry: load } = useFetch(productId, () => getProduct(productId));
  const peek = data ?? getPeek(productId);
  const saved = useIsSaved(productId);
  const scan = recentsStore.use().find((r) => r.id === scanId);

  // Tapping a "More like this" item reuses this page: start at the top.
  useEffect(() => window.scrollTo(0, 0), [productId]);

  const back = () => (window.history.length > 1 ? router.back() : router.replace("/home"));

  const topBar = (
    <div className="pt-safe absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4">
      <button type="button" onClick={back} aria-label="Back" className={glassButton} style={{ "--side": "44px" } as React.CSSProperties}>
        <BackIcon />
      </button>
      {peek && (
        <button
          type="button"
          onClick={() => toggleSaved(peek)}
          aria-label={saved ? "Remove from saved" : "Save"}
          aria-pressed={saved}
          className={glassButton}
          style={{ "--side": "44px" } as React.CSSProperties}
        >
          <IconSwap state={saved ? "on" : "off"}>
            <BookmarkIcon filled={saved} />
          </IconSwap>
        </button>
      )}
    </div>
  );

  if (error && !peek) {
    return (
      <main className="relative min-h-dvh">
        {topBar}
        <div className="px-5 pt-28">
          <ErrorNote message={error} onRetry={load} />
        </div>
      </main>
    );
  }

  const images = data ? data.images : peek?.image_url ? [peek.image_url] : [];
  const tags = data
    ? [data.subcategory, data.category !== "Other" ? data.category : null, data.gender].filter(
        (t): t is string => !!t && t.toLowerCase() !== "all",
      )
    : [];

  return (
    <main className="relative flex min-h-dvh flex-col">
      {topBar}
      <div className="flex-1 pb-32">
        <div className="relative">
          {peek ? (
            <Gallery id={productId} images={images} title={peek.title} />
          ) : (
            <div className="aspect-[4/5] w-full ph-stripes" />
          )}
          {scan && <PinnedScan thumb={scan.thumb} />}
        </div>

        <div className="flex flex-col gap-3 px-5 pb-8 pt-5">
          {peek ? (
            <>
              <div className="flex min-h-7 items-center justify-between gap-3">
                <Link href={`/stores/${peek.store_id}`} className="text-[14px] text-muted underline-offset-4 hover:underline">
                  {peek.brand}
                </Link>
                {match && <MatchTag value={Number(match)} size="md" />}
              </div>
              <h1 className="font-display text-[28px] uppercase leading-[1.02] tracking-[-0.01em]">{peek.title}</h1>
              <p className="text-[22px] font-medium tabular-nums">{formatEgp(peek.price_egp)}</p>
            </>
          ) : (
            <div className="flex flex-col gap-3" aria-hidden>
              <div className="h-4 w-24 rounded bg-line" />
              <div className="h-7 w-3/4 rounded bg-line" />
              <div className="h-6 w-28 rounded bg-line" />
            </div>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <Tag key={t}>{t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()}</Tag>
              ))}
            </div>
          )}

          {data?.store && (
            <Link
              href={`/stores/${data.store.id}`}
              className="press-surface mt-3 flex items-center justify-between gap-3 rounded-[16px] bg-surf px-4 py-3.5"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] font-medium">{data.store.name}</span>
                <span className="truncate text-[13px] text-muted">{data.store.description}</span>
              </div>
              <ArrowRight className="flex-none text-muted" />
            </Link>
          )}
        </div>

        {data && data.similar.length > 0 && (
          <section className="pb-4">
            <SectionLabel>More like this</SectionLabel>
            <div className="no-scrollbar flex gap-3 overflow-x-auto px-5 pb-2 pt-1">
              {data.similar.map((p) => (
                <div key={p.id} className="w-[148px] flex-none">
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* The one action, on the same floating glass as the tab bar. Photos scroll under it. */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] px-3"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 16px)" }}
      >
        <div className="liquid-glass pointer-events-auto rounded-[32px] p-2" style={{ "--side": "64px" } as React.CSSProperties}>
          {data?.product_url ? (
            <a href={data.product_url} target="_blank" rel="noopener noreferrer" className={`${btnPrimary} w-full`}>
              Shop on {data.brand} <ArrowUpRight />
            </a>
          ) : (
            <button type="button" disabled className={`${btnPrimary} w-full`}>
              {data ? "This store has no link for it" : `Shop on ${peek?.brand ?? "the store"}`}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ProductPage() {
  return (
    <Suspense>
      <ProductScreen />
    </Suspense>
  );
}
