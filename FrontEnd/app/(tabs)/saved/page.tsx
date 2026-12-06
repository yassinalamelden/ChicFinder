"use client";

import Link from "next/link";
import { EmptyState, PageHeader, ProductCard, ProductGrid, btnPrimary } from "@/components/ui";
import { savedStore } from "@/lib/stores";

export default function SavedPage() {
  const saved = savedStore.use();
  return (
    <>
      <PageHeader title="Saved" large />
      <div className="px-5 pb-8 pt-4">
        {saved.length === 0 ? (
          <EmptyState
            title="Nothing saved yet"
            body="Open any piece and tap the bookmark. It stays here on this phone."
            action={
              <Link href="/scan" className={btnPrimary}>
                Scan an outfit
              </Link>
            }
          />
        ) : (
          <ProductGrid>
            {saved.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </ProductGrid>
        )}
      </div>
    </>
  );
}
