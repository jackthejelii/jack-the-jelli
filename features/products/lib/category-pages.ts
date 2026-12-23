// Copy and addresses for /category/[slug]. No server imports: the proxy and the
// client grid read this too.

import {
  DEFAULT_SORT,
  type SortOption,
} from "@/features/products/lib/constants";

interface CategoryCopy {
  title: string;
  heading: string;
  description: string;
  intro: string;
}

const CATEGORY_COPY = new Map<string, CategoryCopy>([
  [
    "flame-wallet",
    {
      title: "Flame Wallets, Handmade in Bangladesh",
      heading: "Flame Wallets",
      description:
        "Flame wallets in faux leather, with a flame-shaped cut-out edge where two colours meet. Handmade in Bangladesh, cash on delivery.",
      intro:
        "Each Flame wallet has a flame-shaped cut-out edge where two colours of faux leather meet. They are handmade in Bangladesh, with cash on delivery.",
    },
  ],
  [
    "regular-wallet",
    {
      title: "Regular Faux Leather Wallets, Handmade in Bangladesh",
      heading: "Regular Wallets",
      description:
        "Regular wallets with one clean faux leather face and the debossed emblem. Handmade in Bangladesh, cash on delivery.",
      intro:
        "Each Regular wallet has one clean faux leather face with the debossed emblem. They are handmade in Bangladesh, with cash on delivery.",
    },
  ],
]);

/** Slugs whose old `/collection?category=` address moves (see proxy.ts). */
export function hasCategoryCopy(slug: string): boolean {
  return CATEGORY_COPY.has(slug);
}

export function categoryCopy(slug: string, name: string): CategoryCopy {
  return (
    CATEGORY_COPY.get(slug) ?? {
      title: `${name}, Handmade in Bangladesh`,
      heading: name,
      description: `${name} from Jack The Jelli. Handmade in Bangladesh, cash on delivery.`,
      intro: `Browse ${name} from Jack The Jelli. Every piece is handmade in Bangladesh, with cash on delivery.`,
    }
  );
}

export const COLLECTION_PATH = "/collection";

/** Titled by what is on screen; the layout adds the brand. */
export function collectionTitle(q: string | undefined): string {
  return q ? `“${q}” in The Collections` : "Handmade Wallets: Flame & Regular";
}

export function categoryPath(slug: string): string {
  return `/category/${slug}`;
}

interface CollectionFilterState {
  q?: string;
  category?: string;
  sort?: SortOption;
}

/** The /collection address for a filter state, whatever it holds. */
export function filterHref({
  q,
  category,
  sort,
}: CollectionFilterState): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (sort && sort !== DEFAULT_SORT) params.set("sort", sort);
  return params.size ? `${COLLECTION_PATH}?${params}` : COLLECTION_PATH;
}

/**
 * The address to send a shopper to for a filter state. A category on its own
 * has its own page; search or a non-default sort needs /collection, which
 * reads the query.
 */
export function collectionHref(filters: CollectionFilterState): string {
  const { q, category, sort = DEFAULT_SORT } = filters;
  return category && !q && sort === DEFAULT_SORT
    ? categoryPath(category)
    : filterHref(filters);
}
