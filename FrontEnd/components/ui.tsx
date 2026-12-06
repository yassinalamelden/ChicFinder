"use client";

/* eslint-disable @next/next/no-img-element -- catalog images are served by our API with their own thumbnails */

import { LayoutGroup, motion } from "framer-motion";
import Link from "next/link";
import { ViewTransition, useEffect, useId, useRef, useState } from "react";
import { MORPH } from "@/components/motion";
import { imageUrl } from "@/lib/api";
import { formatEgp } from "@/lib/image";
import { peekProduct } from "@/lib/peek";
import { cn } from "@/lib/utils";
import type { MatchedProduct, ProductSummary } from "@/types/api";

/** One view-transition name per product, so its photo is one object across routes. */
export const photoName = (id: string) => `p-${id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

// --------------------------------------------------------------------------- image

export function ProductImage({
  src,
  alt,
  width = 480,
  className,
  label,
  eager,
}: {
  src?: string | null;
  alt: string;
  width?: 240 | 480 | 800;
  className?: string;
  label?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const url = imageUrl(src, width);
  // A cached photo is marked loaded on the first frame, so a morphing photo never lands blank.
  const markIfCached = (el: HTMLImageElement | null) => {
    if (el?.complete && el.naturalWidth > 0) el.dataset.loaded = "";
  };
  return (
    <div className={cn("relative overflow-hidden ph-stripes", className)}>
      {url && !failed && (
        <img
          ref={markIfCached}
          src={url}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={(e) => {
            e.currentTarget.dataset.loaded = "";
          }}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-200 ease-out data-[loaded]:opacity-100"
        />
      )}
      {(failed || !url) && label && (
        <span className="absolute inset-x-2 bottom-2 text-[12px] leading-snug text-faint">{label}</span>
      )}
    </div>
  );
}

// --------------------------------------------------------------------------- match tag (signature)

/**
 * The signature: how close a piece is to your photo, printed on an ink hang tag
 * with a punched eyelet. Only matched pieces carry one.
 */
export function MatchTag({ value, size = "sm" }: { value: number; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] bg-primary font-medium leading-none text-on-primary tabular-nums",
        size === "sm" ? "h-6 pl-1.5 pr-2 text-[12px]" : "h-7 pl-2 pr-2.5 text-[13px]",
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-on-primary/40" />
      {value}%<span className="sr-only"> match</span>
    </span>
  );
}

// --------------------------------------------------------------------------- product card

export function ProductCard({
  product,
  showStore = true,
  scanId,
}: {
  product: ProductSummary | MatchedProduct;
  showStore?: boolean;
  /** The scan this match came from: its photo is pinned on the product page. */
  scanId?: string;
}) {
  const match = "match" in product ? product.match : undefined;
  const q = new URLSearchParams();
  if (match !== undefined) q.set("m", String(match));
  if (scanId) q.set("r", scanId);
  const href = `/product/${encodeURIComponent(product.id)}${q.size ? `?${q}` : ""}`;
  return (
    <Link href={href} onClick={() => peekProduct(product)} className="group flex flex-col gap-2">
      <div className="relative transition-[scale] duration-150 ease-[var(--ease-out)] group-active:scale-[0.97]">
        <ViewTransition name={photoName(product.id)} share="morph">
          <ProductImage
            src={product.image_url}
            alt={product.title}
            label={product.title}
            className="aspect-[3/4] rounded-[10px] border border-line"
          />
        </ViewTransition>
        {match !== undefined && (
          <span className="absolute right-2 top-2">
            <MatchTag value={match} />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        {showStore && <span className="truncate text-[13px] font-medium">{product.brand}</span>}
        <span className={cn("line-clamp-1 text-[13px]", showStore ? "text-muted" : "font-medium text-ink")}>
          {product.title}
        </span>
        <span className="text-[13px] text-muted tabular-nums">{formatEgp(product.price_egp)}</span>
      </div>
    </Link>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-3 gap-y-6">{children}</div>;
}

/** A skeleton the size of the result: same grid, same card anatomy, nothing reflows when it lands. */
export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <ProductGrid>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2" aria-hidden>
          <div className="aspect-[3/4] rounded-[10px] border border-line ph-stripes" />
          <div className="flex flex-col gap-1.5 py-0.5">
            <div className="h-3.5 w-1/2 rounded bg-line" />
            <div className="h-3.5 w-4/5 rounded bg-line" />
            <div className="h-3.5 w-1/3 rounded bg-line" />
          </div>
        </div>
      ))}
    </ProductGrid>
  );
}

// --------------------------------------------------------------------------- controls

/**
 * A row of filter chips. The selected chip's outline is one element that
 * slides to the chip you tap, so the eye follows the change.
 */
export function ChipRow<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
  className?: string;
}) {
  const id = useId();
  return (
    <LayoutGroup id={id}>
      <div role="group" aria-label={label} className={cn("no-scrollbar flex gap-2 overflow-x-auto px-5", className)}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              aria-pressed={on}
              className={cn(
                "press relative flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[14px]",
                on ? "border-transparent font-medium text-ink" : "border-line text-muted",
              )}
            >
              {on && (
                <motion.span
                  layoutId="chip-on"
                  transition={MORPH}
                  className="absolute inset-0 rounded-full bg-surf shadow-[inset_0_0_0_1.5px_var(--ink)]"
                  style={{ borderRadius: 22 }}
                />
              )}
              <span className="relative">{o.label}</span>
              {o.count !== undefined && <span className="relative text-faint tabular-nums">{o.count}</span>}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-[6px] bg-surf px-2.5 text-[13px] leading-none text-ink">
      {children}
    </span>
  );
}

/** iOS-style segmented control: the raised thumb slides to the chosen segment. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: React.ReactNode }[];
  label: string;
}) {
  const id = useId();
  return (
    <LayoutGroup id={id}>
      <div role="radiogroup" aria-label={label} className="flex rounded-[14px] bg-raised p-1">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "press relative flex h-10 flex-1 items-center justify-center gap-2 rounded-[10px] text-[14px]",
                on ? "font-medium text-ink" : "text-muted",
              )}
            >
              {on && (
                <motion.span
                  layoutId="segment-thumb"
                  transition={MORPH}
                  className="absolute inset-0 bg-surf shadow-raised"
                  style={{ borderRadius: 10 }}
                />
              )}
              <span className="relative flex items-center gap-2">
                {o.icon}
                {o.label}
              </span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/** Primary: ink fill, the one filled action per screen. */
export const btnPrimary =
  "press flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-medium text-on-primary hover:bg-primary-hover active:bg-primary-active disabled:opacity-60";
/** Secondary: the card surface with a hairline, visibly quieter. */
export const btnSecondary =
  "press flex h-12 items-center justify-center gap-2 rounded-full border border-line2 bg-surf px-6 text-[15px] text-ink hover:bg-surf-hover active:bg-surf-active disabled:opacity-60";

// --------------------------------------------------------------------------- layout

/**
 * The iOS large-title header. The page's title is set large in Anton under the
 * bar; once it scrolls under the bar, the bar frosts over and shows the title
 * small. One title per screen, never two.
 */
export function PageHeader({
  title,
  large = false,
  wordmark = false,
  left,
  right,
}: {
  title: string;
  large?: boolean;
  wordmark?: boolean;
  left?: React.ReactNode;
  right?: React.ReactNode;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [titleHidden, setTitleHidden] = useState(!large);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!large || !titleRef.current) return;
    const io = new IntersectionObserver(([e]) => setTitleHidden(!e.isIntersecting), {
      rootMargin: "-64px 0px 0px 0px",
    });
    io.observe(titleRef.current);
    return () => io.disconnect();
  }, [large]);

  return (
    <>
      <header
        className={cn(
          "pt-safe sticky top-0 z-20 transition-[background-color,box-shadow] duration-200 ease-out",
          scrolled ? "bar-glass" : "bg-bg",
        )}
      >
        <div className="flex h-11 items-center justify-between gap-3 px-5 pb-1">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            {left}
            {wordmark ? (
              <span className="font-display text-[17px] uppercase tracking-[0.08em]">{title}</span>
            ) : (
              <span
                aria-hidden={large || undefined}
                className={cn(
                  "truncate text-[16px] font-medium transition-[opacity,translate] duration-200 ease-[var(--ease-out)]",
                  titleHidden ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
                )}
              >
                {title}
              </span>
            )}
          </div>
          {right}
        </div>
      </header>
      {large && (
        <h1 ref={titleRef} className="px-5 pb-1 pt-3 font-display text-[34px] uppercase leading-none tracking-[-0.01em]">
          {title}
        </h1>
      )}
    </>
  );
}

export function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between px-5">
      <h2 className="text-[15px] font-medium">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="text-[17px] font-medium">{title}</p>
      <p className="max-w-[280px] text-[14px] leading-relaxed text-muted">{body}</p>
      {action && <div className="pt-3">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-[12px] bg-surf px-4 py-3 text-[14px]">
      <span className="text-danger">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="press h-9 shrink-0 rounded-full px-3 font-medium">
          Retry
        </button>
      )}
    </div>
  );
}

/** Shows only once a wait passes 300ms, so a fast answer never flashes it. */
export function Spinner() {
  return (
    <div className="appear-late" role="status" aria-label="Loading">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-ink [animation-duration:700ms]" />
    </div>
  );
}
