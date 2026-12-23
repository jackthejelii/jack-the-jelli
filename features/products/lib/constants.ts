// Collection constants shared by the server query layer and the client grid.
// Deliberately free of Mongoose imports so both sides can import one definition
// instead of keeping duplicated copies in sync by hand.

/**
 * Cards shown before "Discover more", which reveals this many again. Large
 * enough that a shopper normally just scrolls. The browser already holds every
 * piece, so this only limits how much is drawn at once; ProductCard lazy-loads
 * photos past the first row as they near the viewport.
 */
export const PRODUCTS_PER_PAGE = 48;

/**
 * Placeholder cards shown while the grid loads or a page is fetched — two rows
 * of the four-column desktop grid. Capped rather than tied to
 * PRODUCTS_PER_PAGE: a screen or two of skeletons reads as "loading", and
 * forty-eight of them is only extra DOM.
 */
export const PRODUCT_SKELETON_COUNT = 8;

export const SORT_OPTIONS = ["newest", "price-asc", "price-desc"] as const;

export type SortOption = (typeof SORT_OPTIONS)[number];

export const DEFAULT_SORT: SortOption = "newest";

/**
 * Pieces the homepage featured strip will show. A cap, not a target — the
 * strip renders whatever the admin has flagged, and nothing at all if that is
 * none. Kept small because a "featured" list long enough to need paging is no
 * longer a selection.
 */
export const FEATURED_LIMIT = 8;

/**
 * Featured pieces needed before the strip loops and drifts on its own.
 *
 * embla's `loop` needs enough slides to fill the viewport *and* the clones it
 * positions on either side; below that it disables looping itself and logs a
 * warning. The widest breakpoint shows four cards, so six is the point where
 * the loop has something to work with and the drift stops looking like a row
 * of three sliding back and forth.
 *
 * Under it the strip stays exactly as it is now — arrows and drag, no
 * movement. That means an admin never has to know this number exists; they
 * flag pieces, and the strip starts moving once there are enough of them.
 */
export const FEATURED_DRIFT_MIN = 6;

/** Rows the predictive search panel shows before deferring to "See all N". */
export const SUGGESTION_LIMIT = 6;

/** Categories are a hint above the product rows, not a second list to scan. */
export const CATEGORY_SUGGESTION_LIMIT = 2;

/** A single letter matches most of the catalogue, so the panel stays shut. */
export const SEARCH_MIN_CHARS = 2;

/**
 * Words one query may carry before the rest are ignored.
 *
 * Every word is tested against every piece on each keystroke. Six is well past
 * any real search of a wallet catalogue — "black croc bifold wallet" is four.
 */
export const SEARCH_MAX_TOKENS = 6;

/**
 * The query split into the words search will actually match on.
 *
 * Lives here, beside the other Mongoose-free constants, because three places
 * need to agree on it: the search itself, the panel's match-reason lookup,
 * and the highlighter that bolds the hit inside a row. If the highlighter
 * tokenised differently it would bold text the query never matched.
 *
 * A plural "s" is stripped because searching the stem is strictly more
 * permissive — "wallet" is a substring of "wallets" but not the reverse — so
 * "wallets" stops coming back empty while "wallet" returns the catalogue.
 * Guarded on length and on a preceding "s" so "dress" doesn't become "dres".
 */
export function searchTokens(query: string): string[] {
  return (
    query
      // NFKC folds styled Unicode back to plain letters — Mathematical Bold out
      // of a caption generator, fullwidth forms, ligatures — so a shopper who
      // pastes a stylised product name searches for the real word instead of
      // codepoints nothing in the catalogue contains.
      .normalize("NFKC")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, SEARCH_MAX_TOKENS)
      .map((token) =>
        token.length >= 4 && /[^s]s$/i.test(token) ? token.slice(0, -1) : token,
      )
  );
}

/** Past searches offered when the box is focused but effectively empty. */
export const RECENT_SEARCHES_LIMIT = 5;

/**
 * Namespaced because an Artifact-style origin is shared with nothing, but the
 * storefront's own localStorage already holds the Zustand cart — an unprefixed
 * "recent-searches" is the kind of key a future feature collides with.
 */
export const RECENT_SEARCHES_KEY = "jtj:recent-searches";

/** Longest query the search box takes and the panel answers. */
export const SEARCH_MAX_LENGTH = 100;

/** How long typing has to stop before the search is saved to the address bar. */
export const SEARCH_SETTLE_MS = 1000;

/** URL search params are untrusted, so they are coerced rather than cast. */
export function toSortOption(value: unknown): SortOption {
  return SORT_OPTIONS.includes(value as SortOption)
    ? (value as SortOption)
    : DEFAULT_SORT;
}

/**
 * How many product pages are prerendered at build time (newest first).
 * Everything past this still renders on first request and is cached from then
 * on, so this trades build time for the cold-render cost of the long tail.
 */
export const PRERENDER_LIMIT = 24;

/**
 * Cache tag for the homepage featured strip. It exists because the strip is a
 * `use cache` component on an otherwise fully static page: without a tag to
 * invalidate, flagging a piece as featured in the admin would not show up on
 * the front page until the cache aged out on its own.
 */
export const FEATURED_PRODUCTS_TAG = "featured-products";

/**
 * Products `app/sitemap.ts` will list. A guard rail, not a target: the protocol
 * caps a single sitemap at 50,000 URLs, and a catalogue anywhere near this
 * number needs splitting via `generateSitemaps` rather than a bigger constant.
 */
export const SITEMAP_LIMIT = 5000;

/**
 * Cache tag for "which products are published, and when did each last change" —
 * the only question `app/sitemap.ts` asks.
 *
 * Separate from FEATURED_PRODUCTS_TAG because the two answer to different
 * events. The featured strip cares about a flag; the sitemap cares about
 * publication, and about the `updatedAt` it reports as `lastModified`. They are
 * invalidated from the same places today, but a tag named for the strip would
 * be the wrong thing to reach for the day the sitemap grows a second reader.
 */
export const CATALOGUE_TAG = "published-catalogue";

/**
 * Cache tag for one product's storefront page (`/collection/[slug]`) and the
 * `getPublicProductBySlug` read behind it. Expired by every write that changes
 * what that page shows: an order taking stock, a cancel / return / draft
 * release putting it back, and any admin edit to the product.
 *
 * Keyed by the product's `_id`, not its slug. The slug is re-derived from the
 * name on every rename (models/Product.ts), so a slug tag would leave the
 * old URL's cached page unreachable by the edit that renamed it. The id never
 * changes, every write path already holds it (order lines snapshot it as
 * `product`), and the entry under the old slug carries it too.
 */
export function productTag(productId: string): string {
  return `product:${productId}`;
}

/**
 * Cache tag for the collection page's category dropdown. Invalidated by every
 * admin category write (features/admin/lib/category-actions.ts) — the only
 * thing that can change the list.
 */
export const CATEGORIES_TAG = "product-categories";
