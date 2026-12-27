import { cacheLife, cacheTag } from "next/cache";
import type { Metadata } from "next";
import { FilteredCollectionGrid } from "@/features/products/components/CollectionGrid";
import { getCategoryFilterOptions } from "@/features/products/lib/categories";
import { collectionTitle } from "@/features/products/lib/category-pages";
import {
  CATALOGUE_TAG,
  CATEGORIES_TAG,
} from "@/features/products/lib/constants";
import { getCatalogue } from "@/features/products/lib/products";
import JsonLd from "@/features/seo/components/JsonLd";
import { breadcrumbSchema } from "@/features/seo/lib/structured-data";

/**
 * One title and one canonical for every filtered address.
 *
 * `?sort=price-asc&category=wallets` and `?category=wallets&sort=price-asc`
 * are the same page twice, so every permutation points at the bare
 * `/collection` rather than splitting ranking signals between near-identical
 * URLs. Deliberately *not* combined with `robots: { index: false }`: noindex
 * and a canonical on the same page are contradictory instructions, and the
 * canonical is the one that keeps the links.
 *
 * The browser retitles the tab for a search (FilteredCollectionGrid).
 */
export const metadata: Metadata = {
  title: collectionTitle(undefined),
  description:
    "Browse flame and regular wallets, handmade in Bangladesh. Cash on delivery anywhere in the country.",
  alternates: { canonical: "/collection" },
};

/**
 * Takes no `searchParams` on purpose. Reading them here renders the page again
 * for every visit (each ad click carries its own fbclid), which was among the
 * largest uses of the Worker's CPU. The grid reads the address in the browser.
 */
export default async function CollectionPage() {
  "use cache";
  // CATALOGUE_TAG is expired by every product and settings write and by
  // sold-out changes; CATEGORIES_TAG by category writes.
  cacheTag(CATALOGUE_TAG, CATEGORIES_TAG);
  cacheLife("days");

  const [products, categories] = await Promise.all([
    getCatalogue(),
    getCategoryFilterOptions(),
  ]);

  return (
    <>
      <JsonLd
        schema={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "The Collections", path: "/collection" },
        ])}
      />
      <FilteredCollectionGrid products={products} categories={categories} />
    </>
  );
}
