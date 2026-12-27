"use client";

import {
  Suspense,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import CollectionFilters from "@/features/products/components/CollectionFilters";
import CollectionHero from "@/features/products/components/CollectionHero";
import DiscoverMoreButton from "@/features/products/components/DiscoverMoreButton";
import ProductCard from "@/features/products/components/ProductCard";
import {
  inCategory,
  searchCatalogue,
  sortProducts,
} from "@/features/products/lib/catalogue-search";
import type { CategoryFilterOption } from "@/features/products/lib/categories";
import {
  COLLECTION_PATH,
  collectionHref,
  collectionTitle,
  filterHref,
} from "@/features/products/lib/category-pages";
import {
  PRODUCTS_PER_PAGE,
  SEARCH_SETTLE_MS,
  toSortOption,
  type SortOption,
} from "@/features/products/lib/constants";
import type { CatalogueProduct } from "@/features/products/lib/types";
import { skipPageView, trackPageView } from "@/features/tracking/lib/track";
import { SITE_NAME } from "@/lib/site";

interface CollectionGridProps {
  /** Every published piece in `category`, newest first. */
  products: CatalogueProduct[];
  categories: CategoryFilterOption[];
  category?: string;
  hero: { categoryName?: string; intro?: string; showBackLink?: boolean };
}

const currentHref = () => window.location.pathname + window.location.search;
const currentQ = () =>
  new URLSearchParams(window.location.search).get("q")?.trim() ?? "";

/**
 * The grid on /collection, where the address holds the search, the category
 * and the sort. They are read in the browser only: reading them on the server
 * would tie the page to one address and stop it being served from the cache.
 *
 * The first HTML is therefore always the full collection, and a filtered link
 * narrows as the page wakes up. Kept apart from CollectionGrid so the category
 * pages, which have no query, never read one.
 */
export function FilteredCollectionGrid({
  products,
  categories,
}: Pick<CollectionGridProps, "products" | "categories">) {
  const [searchParams, setSearchParams] = useState<URLSearchParams | null>(
    null,
  );
  const q = searchParams?.get("q")?.trim() ?? "";
  const category = searchParams?.get("category")?.trim() || undefined;

  // Nothing re-renders the page's metadata here, so the tab, a bookmark and
  // GA4's page title are kept in step by hand.
  useEffect(() => {
    if (!searchParams || window.location.pathname !== COLLECTION_PATH) return;
    document.title = `${collectionTitle(q)} | ${SITE_NAME}`;
  }, [searchParams, q]);

  const shown = useMemo(
    () => inCategory(products, category),
    [products, category],
  );
  // Only a category the filter list knows is named in the hero — a
  // hand-edited slug falls back to "The Collections", same as the select.
  const categoryName = categories.find((c) => c.slug === category)?.name;

  return (
    <>
      {/* useSearchParams opts everything up to the nearest boundary out of the
          cached HTML, so it sits alone in one and the grid stays outside. */}
      <Suspense fallback={null}>
        <AddressReader onRead={setSearchParams} />
      </Suspense>
      <CollectionGrid
        products={shown}
        categories={categories}
        category={category}
        hero={{ categoryName }}
        searchParams={searchParams}
      />
    </>
  );
}

/** Hands the address's query up. A layout effect, so an in-app navigation to a
 *  filtered address never paints the unfiltered grid first. */
function AddressReader({
  onRead,
}: {
  onRead: (searchParams: URLSearchParams) => void;
}) {
  const searchParams = useSearchParams();
  useLayoutEffect(() => onRead(searchParams), [searchParams, onRead]);
  return null;
}

/**
 * The hero, the filters and the results. It holds every piece on the page and
 * searches, sorts and reveals them here, because each of those used to cost a
 * render on the Worker that ran past its CPU limit.
 *
 * On /collection a search or sort rewrites the address in place. Anything that
 * leads to a different page is a real navigation: another category (its own
 * heading and pieces), or a search or sort submitted from /category/[slug],
 * whose address cannot carry one.
 */
export default function CollectionGrid({
  products,
  categories,
  category,
  hero,
  searchParams,
}: CollectionGridProps & {
  /** Only on /collection; a category page ignores its query. Null until the
   *  browser has read the address. */
  searchParams?: URLSearchParams | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const sort = toSortOption(searchParams?.get("sort"));

  // The box owns what is typed, so nothing arriving later can overwrite it.
  const [search, setSearch] = useState("");
  // The address arrives once, just after mount; its search fills the box then.
  const [hasReadAddress, setHasReadAddress] = useState(false);
  if (searchParams && !hasReadAddress) {
    setHasReadAddress(true);
    setSearch(searchParams.get("q")?.trim() ?? "");
  }
  /** The address this component last wrote or read. Any other one came from
   *  elsewhere: Back, Forward, the nav link. */
  const knownHref = useRef<string | null>(null);
  /** The address the last page view was counted for. */
  const countedHref = useRef<string | null>(null);

  useEffect(() => {
    const href = currentHref();
    if (href === knownHref.current) return;
    const isFirst = knownHref.current === null;
    knownHref.current = href;
    countedHref.current = href;
    if (!isFirst) setSearch(currentQ());
  }, [searchParams]);

  /**
   * Puts the filters in the address. `isTyping` marks a search that was only
   * paused on, not submitted: it is saved so refresh and Back keep it, but it
   * is not a page view, and it never leaves the page the shopper is typing on.
   */
  const applyFilters = (
    next: { q: string; category?: string; sort: SortOption },
    isTyping = false,
  ) => {
    const filters = { ...next, q: next.q.trim() };
    const href = isTyping ? filterHref(filters) : collectionHref(filters);
    const [path] = href.split("?");
    const here = window.location.pathname;

    if (
      path !== COLLECTION_PATH ||
      path !== here ||
      next.category !== category
    ) {
      // Clearing a search that was only typed on a category page is already
      // done: the address never had it. /collection is no such case, because
      // its category sits in the query, which `here` leaves out.
      if (isTyping || (href === here && here !== COLLECTION_PATH)) return;
      knownHref.current = href;
      countedHref.current = href;
      startTransition(() => router.replace(href));
      return;
    }

    const isCounted = !isTyping && href !== countedHref.current;
    if (isCounted) countedHref.current = href;
    knownHref.current = href;

    if (href === currentHref()) {
      // Submitted after the pause had already written the address.
      if (isCounted) trackPageView();
      return;
    }
    if (!isCounted) skipPageView(href);
    // The state argument stays null: the router's patched History API then
    // keeps its own state on the entry and updates useSearchParams.
    window.history.replaceState(null, "", href);
  };

  const saveTypedSearch = () => {
    // Until the address is read, an empty box does not mean an empty search.
    if (searchParams === null) return;
    // A history write cancels a navigation that is under way.
    if (isPending || search.trim() === currentQ()) return;
    applyFilters({ q: search, category, sort }, true);
  };

  const onSettled = useEffectEvent(saveTypedSearch);
  useEffect(() => {
    const href = window.location.href;
    const timer = setTimeout(() => {
      // Moved on since (Back, say): the text no longer belongs to this address.
      if (window.location.href === href) onSettled();
    }, SEARCH_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const clearFilters = (nextCategory: string | undefined) => {
    setSearch("");
    applyFilters({ q: "", category: nextCategory, sort });
  };

  // Deferred so a keystroke paints before the cards are re-laid out.
  const shownQ = useDeferredValue(search.trim());
  const matches = useMemo(
    () => sortProducts(searchCatalogue(products, categories, shownQ), sort),
    [products, categories, shownQ, sort],
  );

  // "Discover more" belongs to one result set; any other starts from the top.
  const resultKey = JSON.stringify([shownQ, category, sort]);
  const [revealed, setRevealed] = useState({ key: resultKey, pages: 1 });
  const pages = revealed.key === resultKey ? revealed.pages : 1;

  // The entrance plays once per visit. After the first search or sort, cards
  // come, go and change places without it.
  const [firstKey] = useState(resultKey);
  const [hasFiltered, setHasFiltered] = useState(false);
  if (!hasFiltered && resultKey !== firstKey) setHasFiltered(true);

  // Memoised so the keystroke's own render skips the cards; only the deferred
  // one that follows touches them.
  //
  // Deliberately a mount animation rather than the scroll-driven Reveal the
  // homepage uses: this is the catalogue, and cards that stayed invisible until
  // an observer hydrated would be the wrong trade on the page people come here
  // to browse. Same tokens, so it still reads as one system. The delay is
  // capped so a long result set never ends in a card waiting two seconds.
  const cards = useMemo(
    () =>
      matches.slice(0, pages * PRODUCTS_PER_PAGE).map((product, i) => (
        <div
          key={product.id}
          className={
            hasFiltered
              ? undefined
              : "animate-in fade-in slide-in-from-bottom-4 fill-mode-both ease-editorial duration-(--motion-reveal)"
          }
          style={
            hasFiltered
              ? undefined
              : {
                  animationDelay: `calc(${Math.min(i, 5)} * var(--motion-stagger))`,
                }
          }
        >
          <ProductCard product={product} priority={i < 4} />
        </div>
      )),
    [matches, pages, hasFiltered],
  );

  // Genuinely nothing published, as opposed to nothing left after filtering —
  // the first has no filter to clear and shouldn't be offered one.
  const isEmptyCatalogue = matches.length === 0 && !shownQ && !category;

  return (
    <>
      <CollectionHero {...hero} total={matches.length} />

      {/* data-collection / data-results pair with the [data-pending] flag
          CollectionFilters sets on its own row: while a navigation is
          resolving, the results it is about to replace step back. The rule
          lives in app/globals.css. */}
      <section
        className="px-2 pt-6 pb-28 md:px-3 md:pt-8 md:pb-36"
        data-collection=""
      >
        <div className="px-2 md:px-3">
          <CollectionFilters
            products={products}
            categories={categories}
            category={category}
            sort={sort}
            search={search}
            isPending={isPending}
            onSearchChange={setSearch}
            onSearchBlur={saveTypedSearch}
            onApply={(change) =>
              applyFilters({ q: search, category, sort, ...change })
            }
          />
        </div>

        {cards.length > 0 ? (
          <div
            className="mt-8 grid grid-cols-2 gap-2 md:mt-10 md:gap-3 lg:grid-cols-4"
            data-results=""
          >
            {cards}
          </div>
        ) : (
          <div
            role="status"
            className="chrome-panel mt-8 flex flex-col items-center gap-6 px-6 py-20 text-center md:mt-10 md:py-28"
            data-results=""
          >
            <p className="chrome-display text-[clamp(2.2rem,6vw,4.5rem)]">
              {isEmptyCatalogue ? (
                "Check back soon"
              ) : (
                <>
                  Nothing <span className="chrome-outline-text">here</span>
                </>
              )}
            </p>
            <p className="max-w-sm text-[14px] leading-relaxed text-white/65">
              {isEmptyCatalogue
                ? "No pieces are available yet. Check back soon."
                : "No pieces match your filters."}
            </p>
            {/* A filtered-to-nothing grid used to end in prose telling the
                shopper to clear a filter, without giving them anything to press.
                These are that sentence made operable. */}
            {!isEmptyCatalogue && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                {shownQ && (
                  <button
                    type="button"
                    onClick={() => clearFilters(category)}
                    className="chrome-label border-border text-foreground hover:border-foreground h-12 border px-6 transition-colors duration-300"
                  >
                    Clear search
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => clearFilters(undefined)}
                  className="chrome-cta chrome-label h-12 px-6"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        )}

        <DiscoverMoreButton
          onClick={() => setRevealed({ key: resultKey, pages: pages + 1 })}
          hasMore={cards.length < matches.length}
          addedCount={
            pages > 1 ? cards.length - (pages - 1) * PRODUCTS_PER_PAGE : 0
          }
        />
      </section>
    </>
  );
}
