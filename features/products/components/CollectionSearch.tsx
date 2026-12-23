"use client";

import {
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Clock, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getSuggestions } from "@/features/products/lib/catalogue-search";
import type { CategoryFilterOption } from "@/features/products/lib/categories";
import {
  RECENT_SEARCHES_KEY,
  RECENT_SEARCHES_LIMIT,
  SEARCH_MAX_LENGTH,
  SEARCH_MIN_CHARS,
  type SortOption,
} from "@/features/products/lib/constants";
import { collectionHref } from "@/features/products/lib/category-pages";
import { formatPrice } from "@/features/products/lib/format";
import { highlightMatch } from "@/features/products/lib/highlight";
import type {
  CatalogueProduct,
  CategorySuggestion,
  ProductSuggestion,
} from "@/features/products/lib/types";

/**
 * One keyboard-addressable row in the panel. Flattened across both groups so
 * arrow keys walk a single list regardless of how the rows are grouped visually.
 */
type Row =
  | {
      kind: "category";
      key: string;
      href: string;
      category: CategorySuggestion;
    }
  | { kind: "product"; key: string; href: string; product: ProductSuggestion }
  /** A past search, offered while the box is focused but effectively empty. */
  | { kind: "recent"; key: string; query: string }
  /** The way out of a search that matched nothing. */
  | { kind: "browse"; key: string }
  | { kind: "all"; key: string; total: number };

/** "yellow" / "yellow or green" — the colour words a fruitless query named. */
const listColours = (families: string[]) =>
  new Intl.ListFormat("en", { type: "disjunction" }).format(families);

/**
 * The collection's search box, with a predictive panel underneath.
 *
 * Suggestions come from the pieces already on the page, through the same
 * search as the grid behind the panel, so they answer on every keystroke
 * without a request. The address bar is CollectionGrid's business.
 *
 * Implements the WAI-ARIA combobox pattern by hand: neither cmdk nor a popover
 * primitive is installed, and one dropdown doesn't earn a dependency.
 */
export default function CollectionSearch({
  products,
  categories,
  sort,
  value: search,
  onChange,
  onBlur,
  onSearch,
}: {
  /** The pieces in the category being browsed; see getSuggestions. */
  products: CatalogueProduct[];
  categories: CategoryFilterOption[];
  sort: SortOption;
  /** What is typed, trailing spaces included. */
  value: string;
  onChange: (value: string) => void;
  /** Focus left the widget, or is about to leave the page. */
  onBlur: () => void;
  /** The shopper committed to this search. */
  onSearch: (value: string) => void;
}) {
  const router = useRouter();
  const listboxId = useId();

  const [isOpen, setIsOpen] = useState(false);
  /** -1 means nothing is active, so Enter submits the raw query. */
  const [activeIndex, setActiveIndex] = useState(-1);

  /**
   * Past searches, read from localStorage on first focus rather than during
   * render — reading it in the render path makes the server and client markup
   * disagree. Every access is wrapped: Safari in private mode throws on both
   * read and write rather than returning null.
   */
  const [recent, setRecent] = useState<string[]>([]);

  const loadRecent = () => {
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      setRecent(
        Array.isArray(parsed)
          ? parsed
              .filter((entry): entry is string => typeof entry === "string")
              .slice(0, RECENT_SEARCHES_LIMIT)
          : [],
      );
    } catch {
      setRecent([]);
    }
  };

  const writeRecent = (next: string[]) => {
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // A shopper who can't persist history can still search.
    }
  };

  const rememberSearch = (value: string) => {
    const entry = value.trim();
    if (entry.length < SEARCH_MIN_CHARS) return;
    writeRecent(
      [
        entry,
        ...recent.filter(
          (previous) => previous.toLowerCase() !== entry.toLowerCase(),
        ),
      ].slice(0, RECENT_SEARCHES_LIMIT),
    );
  };

  const query = search.trim();
  const isIdle = query.length < SEARCH_MIN_CHARS;

  // Changing the text invalidates whichever row was highlighted. Text that
  // changed from outside (Back, a "Clear" button) also closes the panel.
  // Adjusted during render rather than in an effect, which would cascade.
  const [typed, setTyped] = useState(search);
  const [activeQuery, setActiveQuery] = useState(query);
  if (typed !== search) {
    setTyped(search);
    setIsOpen(false);
  }
  if (activeQuery !== query) {
    setActiveQuery(query);
    setActiveIndex(-1);
  }

  const changeText = (value: string) => {
    setTyped(value);
    onChange(value);
  };

  const results = useMemo(
    () => getSuggestions(products, categories, search),
    [products, categories, search],
  );
  // Only text past the length limit, which the box itself won't take, differs.
  const isAnswered = !isIdle && results.q === query;

  const rows = useMemo<Row[]>(() => {
    // Nothing typed yet: the panel offers where the shopper has already been
    // rather than sitting there blank.
    if (isIdle) {
      return recent.map((entry) => ({
        kind: "recent" as const,
        key: `recent-${entry}`,
        query: entry,
      }));
    }

    if (!isAnswered) return [];

    // Picking a category replaces the text search rather than stacking on top
    // of it — otherwise the grid would come back filtered by both.
    const categoryRows = results.categories.map((category): Row => ({
      kind: "category",
      key: `category-${category.slug}`,
      href: collectionHref({ category: category.slug, sort }),
      category,
    }));

    const productRows = results.products.map((product): Row => ({
      kind: "product",
      key: `product-${product.slug}`,
      href: `/collection/${product.slug}`,
      product,
    }));

    return [
      ...categoryRows,
      ...productRows,
      ...(results.total > results.products.length
        ? [{ kind: "all" as const, key: "all", total: results.total }]
        : []),
      // A search that found no pieces ends in a door rather than a full stop.
      // Offered even when a category matched, since the category shortcut
      // narrows where this widens.
      ...(productRows.length
        ? []
        : [{ kind: "browse" as const, key: "browse" }]),
    ];
  }, [results, isAnswered, sort, isIdle, recent]);

  // The detail route is prerenderable, so warming it while the row is merely
  // highlighted makes the eventual push feel instant.
  useEffect(() => {
    const row = rows[activeIndex];
    if (row?.kind === "product") router.prefetch(row.href);
  }, [rows, activeIndex, router]);

  const close = () => {
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const activateRow = (row: Row) => {
    close();
    switch (row.kind) {
      case "all":
        rememberSearch(query);
        onSearch(query);
        break;
      case "recent":
        changeText(row.query);
        rememberSearch(row.query);
        onSearch(row.query);
        break;
      case "browse":
        // Drops the query rather than the whole filter set — the category
        // select is its own control and clearing it from here would undo a
        // choice the shopper never asked to lose.
        changeText("");
        onSearch("");
        break;
      default:
        // Saved first: writing the address after the push would cancel it.
        onBlur();
        router.push(row.href);
    }
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    close();
    rememberSearch(query);
    onSearch(query);
  };

  const clearSearch = () => {
    changeText("");
    close();
    onSearch("");
  };

  const forgetSearch = (entry: string) =>
    writeRecent(recent.filter((previous) => previous !== entry));

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      // Closes the panel but keeps the text — Escape shouldn't cost the query.
      close();
      return;
    }
    if (!isOpen || rows.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((index) => (index + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((index) => (index <= 0 ? rows.length - 1 : index - 1));
    } else if (e.key === "Enter" && rows[activeIndex]) {
      // Only claim Enter when a row is highlighted; otherwise it falls through
      // to the form and runs the ordinary search.
      e.preventDefault();
      activateRow(rows[activeIndex]);
    }
  };

  // Distinct from "no rows": a fruitless query still renders the browse row,
  // so the message is what has to be keyed off the product count.
  const showEmpty = isAnswered && !results.products.length;
  const isPanelOpen = isOpen && rows.length > 0;
  const activeId = activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined;

  const rowClasses = (index: number) =>
    `flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 ${
      index === activeIndex ? "bg-white/[0.07]" : ""
    }`;

  return (
    <div
      className="relative w-full"
      onBlur={(e) => {
        // Focus genuinely leaving the widget, not moving inside it.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          close();
          onBlur();
        }
      }}
    >
      <form onSubmit={submitSearch} role="search" className="relative">
        <button
          type="submit"
          aria-label="Search"
          className="absolute top-1/2 left-3 z-10 -translate-y-1/2"
        >
          <Search className="text-on-surface-variant h-4 w-4" />
        </button>
        <Input
          value={search}
          onChange={(e) => {
            changeText(e.target.value);
            // Always open now: below the minimum length the panel has recent
            // searches to show, and `isPanelOpen` closes it when it has not.
            setIsOpen(true);
          }}
          onFocus={() => {
            loadRecent();
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search collection..."
          aria-label="Search collection"
          maxLength={SEARCH_MAX_LENGTH}
          role="combobox"
          aria-expanded={isPanelOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          className="border-border hover:border-foreground focus-visible:border-foreground h-11 rounded-none border bg-transparent py-2 pr-9 pl-9 text-[15px] shadow-none focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
        />
        {search && (
          <button
            type="button"
            onClick={clearSearch}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 -translate-y-1/2"
          >
            <X className="text-on-surface-variant h-4 w-4" />
          </button>
        )}
      </form>

      {isPanelOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          data-lenis-prevent
          /* max-h: a matched category can pull in a full six rows plus the
             footer, which ran off the bottom of the viewport at the top of the
             page. Scroll inside the panel rather than off the screen. */
          className="bg-popover border-border absolute top-full left-0 z-50 mt-1 max-h-[min(60vh,28rem)] w-full overflow-y-auto border sm:w-[max(100%,24rem)]"
        >
          {showEmpty && (
            <p className="text-on-surface-variant font-plain px-3 py-4 text-[14px]">
              {results.colorFamilies.length
                ? // The query was understood, the colour just isn't in stock.
                  // Saying so is the difference between a search that failed
                  // and a search that answered.
                  `No pieces in ${listColours(results.colorFamilies)} right now.`
                : `No pieces match “${query}”.`}
            </p>
          )}

          {rows.some((row) => row.kind === "recent") && (
            <div role="group" aria-label="Recent searches">
              <div className="text-on-surface-variant chrome-label flex items-center justify-between px-3 pt-3 pb-1">
                <span>Recent</span>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    writeRecent([]);
                  }}
                  className="hover:text-foreground transition-colors duration-150"
                >
                  Clear
                </button>
              </div>
              {rows.map((row, index) =>
                row.kind !== "recent" ? null : (
                  <div
                    key={row.key}
                    id={`${listboxId}-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      activateRow(row);
                    }}
                    className={rowClasses(index)}
                  >
                    <Clock
                      aria-hidden
                      className="text-on-surface-variant size-3.5 shrink-0"
                    />
                    <span className="text-foreground truncate text-[14px]">
                      {row.query}
                    </span>
                    {/* Not a <button>: it sits inside a role="option", where a
                        nested control is invalid ARIA and unreachable by the
                        arrow keys anyway. Keyboard users drop the entry by
                        searching something else; this is a pointer affordance. */}
                    <span
                      role="presentation"
                      aria-hidden
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        forgetSearch(row.query);
                      }}
                      className="text-on-surface-variant hover:text-foreground ml-auto cursor-pointer p-1 transition-colors duration-150"
                    >
                      <X className="size-3.5" />
                    </span>
                  </div>
                ),
              )}
            </div>
          )}

          {rows.some((row) => row.kind === "category") && (
            <div role="group" aria-label="Categories">
              {rows.map((row, index) =>
                row.kind !== "category" ? null : (
                  <div
                    key={row.key}
                    id={`${listboxId}-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseEnter={() => setActiveIndex(index)}
                    // mousedown, not click: activation has to beat the blur
                    // that would otherwise close the panel first.
                    onMouseDown={(e) => {
                      e.preventDefault();
                      activateRow(row);
                    }}
                    className={rowClasses(index)}
                  >
                    <span className="text-foreground font-plain text-[14px]">
                      {highlightMatch(row.category.name, query)}
                    </span>
                    <span className="text-on-surface-variant chrome-label ml-auto">
                      Category
                    </span>
                  </div>
                ),
              )}
            </div>
          )}

          {rows.some((row) => row.kind === "product") && (
            <div
              role="group"
              aria-label="Products"
              className="border-border border-t first:border-t-0"
            >
              {rows.map((row, index) =>
                row.kind !== "product" ? null : (
                  <div
                    key={row.key}
                    id={`${listboxId}-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      activateRow(row);
                    }}
                    className={rowClasses(index)}
                  >
                    <div className="relative size-10 shrink-0 overflow-hidden bg-[#ececea]">
                      <Image
                        src={row.product.thumbnail || "/image-placeholder.jpg"}
                        alt=""
                        fill
                        loading="lazy"
                        sizes="40px"
                        // contain, matching ProductCard — an off-spec upload
                        // letterboxes rather than being sliced.
                        className="object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-foreground font-plain truncate text-[14px] leading-[1.5]">
                        {highlightMatch(row.product.name, query)}
                      </p>
                      <p className="text-on-surface-variant font-plain flex items-center gap-1.5 text-[13px] leading-[1.5]">
                        <span>{formatPrice(row.product.price)}</span>
                        {/* Why this row is here at all. Searching "yellow"
                            and being handed "Flame Bifold — Croc" reads as a
                            broken search until the Citron swatch says
                            otherwise. */}
                        {row.product.matchedColor && (
                          <>
                            <span
                              aria-hidden
                              className="border-border size-2.5 shrink-0 border"
                              style={{
                                background: row.product.matchedColor.hex,
                              }}
                            />
                            <span className="truncate">
                              {row.product.matchedColor.color}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          {rows.map((row, index) =>
            row.kind !== "all" ? null : (
              <div
                key={row.key}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  activateRow(row);
                }}
                className={`text-foreground chrome-label border-border cursor-pointer border-t px-3 py-3.5 text-center transition-colors duration-150 ${
                  index === activeIndex ? "bg-white/[0.07]" : ""
                }`}
              >
                See all {row.total} results →
              </div>
            ),
          )}

          {rows.map((row, index) =>
            row.kind !== "browse" ? null : (
              <div
                key={row.key}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  activateRow(row);
                }}
                className={`text-foreground chrome-label border-border cursor-pointer border-t px-3 py-3.5 text-center transition-colors duration-150 ${
                  index === activeIndex ? "bg-white/[0.07]" : ""
                }`}
              >
                Browse all pieces →
              </div>
            ),
          )}
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {isPanelOpen && isAnswered
          ? results.total === 0
            ? results.colorFamilies.length
              ? `No pieces in ${listColours(results.colorFamilies)}. Browse all pieces to start over.`
              : "No results."
            : `${results.total} result${results.total === 1 ? "" : "s"} available.`
          : ""}
      </p>
    </div>
  );
}
