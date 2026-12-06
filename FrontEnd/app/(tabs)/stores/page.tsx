"use client";

import Link from "next/link";
import { ErrorNote, PageHeader, ProductImage } from "@/components/ui";
import { getStores } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";
import type { Store } from "@/types/api";

function StoreCard({ store }: { store: Store }) {
  const categories = store.categories.filter((c) => c !== "Other").slice(0, 3).join(", ");
  return (
    <Link href={`/stores/${store.id}`} className="press-surface flex flex-col gap-3 rounded-[16px] bg-surf p-2 pb-4">
      {/* inner radius: 16 outer − 8 padding = 8 */}
      <div className="grid h-[132px] grid-cols-3 gap-0.5 overflow-hidden rounded-[8px]">
        {[0, 1, 2].map((i) => (
          <ProductImage key={i} src={store.cover_images[i]} alt="" width={240} className="h-full" />
        ))}
      </div>
      <div className="flex flex-col gap-1 px-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-[17px] font-medium">{store.name}</p>
          <span className="flex-none text-[13px] text-muted tabular-nums">{store.product_count.toLocaleString()} pieces</span>
        </div>
        <p className="text-[14px] leading-[1.45] text-muted">{store.description}</p>
        {categories && <p className="text-[13px] text-faint">{categories}</p>}
      </div>
    </Link>
  );
}

export default function StoresPage() {
  const { data: stores, error, retry } = useFetch("stores", getStores);

  return (
    <>
      <PageHeader title="Stores" large />
      <div className="flex flex-col gap-4 px-5 pb-8">
        <p className="text-[15px] text-muted">
          {stores ? `Every scan searches these ${stores.length} stores.` : "Every scan searches these stores."}
        </p>
        {error && <ErrorNote message={error} onRetry={retry} />}
        <div className="flex flex-col gap-3">
          {stores
            ? stores.map((s) => <StoreCard key={s.id} store={s} />)
            : !error &&
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex flex-col gap-3 rounded-[16px] bg-surf p-2 pb-4" aria-hidden>
                  <div className="h-[132px] rounded-[8px] ph-stripes" />
                  <div className="flex flex-col gap-2 px-2">
                    <div className="h-4 w-1/3 rounded bg-line" />
                    <div className="h-3.5 w-4/5 rounded bg-line" />
                  </div>
                </div>
              ))}
        </div>
      </div>
    </>
  );
}
