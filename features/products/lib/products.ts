import { cacheLife, cacheTag } from "next/cache";
import { Types, type QueryFilter } from "mongoose";
import { familiesForWord, hexFamilies, type ColorFamily } from "@/lib/color";
import { connectDB } from "@/lib/db";
import { escapeRegex, slugify } from "@/lib/slug";
import { foldStyledText } from "@/lib/text";
import { Category, Product, type IProduct } from "@/models";
import {
  CATALOGUE_TAG,
  CATEGORY_SUGGESTION_LIMIT,
  DEFAULT_SORT,
  FEATURED_LIMIT,
  FEATURED_PRODUCTS_TAG,
  PRERENDER_LIMIT,
  PRODUCTS_PER_PAGE,
  SEARCH_MIN_CHARS,
  SITEMAP_LIMIT,
  SUGGESTION_LIMIT,
  productTag,
  searchTokens,
  type SortOption,
} from "@/features/products/lib/constants";
import type {
  CategorySuggestion,
  Product as PublicProduct,
  ProductDetail,
  SuggestionsResult,
} from "@/features/products/lib/types";

// Server-only: pulls in Mongoose. Returns plain, serializable objects since
// Mongoose docs don't cross the server/client boundary (§6.3).

// `_id` breaks ties on every sort. Without it Mongo's ordering is unstable
// between the separate skip/limit queries that back "Discover More", so two
// products at the same price could both appear on page 1 and page 2 while a
// third never appears at all.
const SORT_MAP: Record<SortOption, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  "price-asc": { price: 1, _id: 1 },
  "price-desc": { price: -1, _id: 1 },
};

type PopulatedCategory = { _id: Types.ObjectId; name: string } | null;

/** The projection behind a search suggestion — see getProductSuggestions. */
type LeanSuggestion = {
  slug: string;
  name: string;
  price: number;
  variants?: { color?: string; hex?: string; images?: { url: string }[] }[];
};

/** A lean product with its category ref resolved by populate. */
type LeanProduct = Omit<IProduct, "category"> & {
  _id: Types.ObjectId;
  category: PopulatedCategory;
};

/** The one place the populate/lean incantation lives. */
function findLeanProducts(
  filter: QueryFilter<IProduct>,
  {
    sort,
    skip = 0,
    limit,
  }: { sort: Record<string, 1 | -1>; skip?: number; limit: number },
): Promise<LeanProduct[]> {
  return Product.find(filter)
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .populate<{ category: PopulatedCategory }>("category", "name")
    .lean<LeanProduct[]>();
}

function toPublicProduct(product: LeanProduct): PublicProduct {
  return {
    id: String(product._id),
    slug: product.slug,
    name: product.name,
    price: product.price,
    // A category deleted out from under a product shouldn't crash the grid.
    category: product.category?.name ?? "Uncategorised",
    variants: (product.variants ?? []).map((variant) => ({
      id: String(variant._id),
      color: variant.color,
      hex: variant.hex,
      stock: variant.stock,
      thumbnail: variant.images?.[0]?.url,
    })),
  };
}

function toProductDetail(product: LeanProduct): ProductDetail {
  return {
    id: String(product._id),
    slug: product.slug,
    name: product.name,
    // A category deleted out from under a product shouldn't crash the page.
    category: product.category?.name ?? "Uncategorised",
    price: product.price,
    // Also folded on save (models/Product.ts); this catches descriptions
    // stored before that, so they render in the site font without a re-save.
    description: product.description
      ? foldStyledText(product.description)
      : product.description,
    material: product.material,
    dimensions: product.dimensions,
    variants: (product.variants ?? []).map((variant) => ({
      id: String(variant._id),
      color: variant.color,
      hex: variant.hex,
      sku: variant.sku,
      stock: variant.stock,
      images: (variant.images ?? []).map((image) => ({
        url: image.url,
        publicId: image.publicId,
      })),
    })),
  };
}

/**
 * Categories are addressed by slug, never by `_id` — an ObjectId in a link is
 * unreadable and, worse, only valid against the database it was copied from.
 */
async function resolveCategoryId(
  slug: string | undefined,
): Promise<Types.ObjectId | null> {
  const normalised = slug?.trim().toLowerCase();
  if (!normalised) return null;

  const category = await Category.findOne({ slug: normalised })
    .select("_id")
    .lean<{ _id: Types.ObjectId } | null>();

  return category?._id ?? null;
}

type LeanCategory = { _id: Types.ObjectId; name: string; slug: string };

interface SearchMatch {
  /** Merged into the product filter. */
  filter: QueryFilter<IProduct>;
  /** The categories the query hit, for the search panel's shortcut rows. */
  categories: LeanCategory[];
  /**
   * Colour families the query actually named, in the order they were typed.
   * Empty for the ordinary case of a query with no colour word in it. The
   * panel uses this to say "no pieces in yellow" rather than a bare "no
   * results", and to explain which swatch made a row match.
   */
  colorFamilies: ColorFamily[];
}

/**
 * Every distinct swatch in the published catalogue, bucketed into families.
 *
 * Cached rather than read per search for the reason `getSitemapProducts` is:
 * this answers a question about the catalogue as a whole, not about one
 * shopper's query, and re-deriving it on every keystroke would put a second
 * Atlas round trip in front of a box that is already debounced to 180ms.
 * `CATALOGUE_TAG` is invalidated by every admin product write, so adding a
 * colourway makes it searchable immediately rather than a day later.
 *
 * Returns plain strings only — a `use cache` boundary serializes what crosses
 * it, and `distinct` on a subdocument path hands back primitives, so there is
 * nothing here that needs the rebuild `getSitemapProducts` does.
 */
async function getSwatchFamilies(): Promise<
  { hex: string; families: ColorFamily[] }[]
> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("days");

  await connectDB();

  const hexes = await Product.distinct("variants.hex", { status: "Published" });

  return hexes
    .filter((hex): hex is string => typeof hex === "string")
    .map((hex) => ({ hex, families: hexFamilies(hex) }));
}

/**
 * The one definition of what "searching the collection" means, shared by the
 * grid and the predictive panel. If only one of them knew about the category
 * widening, the panel's "See all 7 results" would land on a grid showing 3.
 *
 * Three things have to be true at once for this to feel like search rather
 * than a substring test:
 *
 * 1. **Words are matched independently.** The query is split on whitespace and
 *    every token must match *something*, but not the same something and not in
 *    the typed order — so "croc flame" finds "Flame Bifold — Croc", which a
 *    single contiguous regex never could.
 * 2. **A token can match a colourway.** `variants.color` is where colour lives
 *    (a colourway is a variant inside a product, not a sibling product), and
 *    `features/admin/lib/products.ts` already reaches into the array the same
 *    way for SKUs.
 * 3. **A token can match a colour the catalogue doesn't have a word for.** The
 *    colourways are named editorially — Citron, Oxblood, Taupe — and shoppers
 *    type "yellow", "red", "brown". `familiesForWord` turns the shopper's word
 *    into families and `getSwatchFamilies` turns the catalogue's stored `hex`
 *    values into the same vocabulary, so the two meet without anyone
 *    maintaining a synonym list. This is the case that sent "yellow" home
 *    empty-handed while three Citron pieces sat in the grid.
 *
 * The hex path and the name path both stay in the `$or` rather than one
 * replacing the other: a two-tone colourway ("Cobalt & Crimson") stores a
 * single hex, so the family lookup only ever sees one of its halves and the
 * name regex has to cover the other.
 */
async function matchSearch(search: string): Promise<SearchMatch> {
  const tokens = searchTokens(search);

  // The whole query as one phrase, so an exact hit on a multi-word name stays
  // a match even when one of its words finds nothing on its own. Escaped so a
  // stray "(" in the search box can't throw a regex error.
  const phrase = new RegExp(escapeRegex(search), "i");

  // Unbounded on purpose: a storefront has a handful of categories, and every
  // token has to be tested against all of them. Filtering in memory rather
  // than with a second round trip per token is the whole reason it's a
  // find-all — two categories is not a query worth optimising.
  const [allCategories, swatches] = await Promise.all([
    Category.find({})
      .sort({ name: 1 })
      .select("name slug")
      .lean<LeanCategory[]>(),
    getSwatchFamilies(),
  ]);

  const colorFamilies: ColorFamily[] = [];

  // `searchTokens` has already stemmed these, so nothing else here needs to
  // know about plurals.
  const tokenPattern = (token: string) => new RegExp(escapeRegex(token), "i");

  /** Every field one token is allowed to match. */
  const branchesFor = (token: string): QueryFilter<IProduct>[] => {
    const pattern = tokenPattern(token);

    const branches: QueryFilter<IProduct>[] = [
      { name: pattern },
      { "variants.color": pattern },
      // Empty across the catalogue today, but they are one line each and they
      // stop this being rediscovered the day the admin starts filling them in.
      { description: pattern },
      { material: pattern },
      { tags: pattern },
    ];

    // The slug, which is the only *normalised* copy of the name the database
    // holds: `slugify` runs NFKD before stripping, so a name typed in styled
    // Unicode — Mathematical Bold pasted out of a caption generator, say —
    // still lands here as plain ASCII. `$regex` matches stored bytes and has
    // no way to fold them itself, so without this branch a product displayed
    // as "Caution Yellow" is unreachable by the word "caution".
    //
    // Free rather than denormalised: the slug is already written, already
    // unique-indexed, and already kept in step with the name by the model's
    // pre-validate hook. It also quietly handles accents ("café" -> "cafe")
    // and punctuation the name carries but nobody types.
    const slugToken = slugify(token);
    if (slugToken) {
      branches.push({ slug: new RegExp(escapeRegex(slugToken), "i") });
    }

    // Per token, not per phrase. Matching the category against the whole query
    // is what made "black wallet" return nothing: neither category is called
    // "black wallet", so the widening never fired and the token "wallet" had
    // no field of its own to match.
    const categoryIds = allCategories
      .filter((category) => pattern.test(category.name))
      .map((category) => category._id);
    if (categoryIds.length) branches.push({ category: { $in: categoryIds } });

    const families = familiesForWord(token);
    if (families.length) {
      const hexes = swatches
        .filter((swatch) =>
          swatch.families.some((family) => families.includes(family)),
        )
        .map((swatch) => swatch.hex);

      for (const family of families) {
        if (!colorFamilies.includes(family)) colorFamilies.push(family);
      }

      // An unstocked colour word still counts as understood — it is why the
      // empty state can say "no pieces in yellow" — but an empty `$in` would
      // match nothing *and* cost a branch, so it is left off the query.
      if (hexes.length) branches.push({ "variants.hex": { $in: hexes } });
    }

    return branches;
  };

  // One token is the overwhelmingly common case and needs no wrapper at all.
  const filter: QueryFilter<IProduct> =
    tokens.length <= 1
      ? { $or: branchesFor(tokens[0] ?? search) }
      : {
          $or: [
            // Either the words appear together exactly as typed...
            { name: phrase },
            { "variants.color": phrase },
            { description: phrase },
            // ...including against the slug, where the phrase's spaces have to
            // become dashes to line up with how it was written.
            ...(slugify(search)
              ? [{ slug: new RegExp(escapeRegex(slugify(search)), "i") }]
              : []),
            // ...or every word finds a home of its own, in any field and in
            // any order — which is what lets "croc flame" find the piece that
            // is actually called "Flame Bifold — Croc".
            { $and: tokens.map((token) => ({ $or: branchesFor(token) })) },
          ],
        };

  // The shortcut rows the panel offers. The phrase is the better answer when
  // it hits one ("flame wallet" means the Flame Wallet category, not both),
  // and the per-token fallback is what keeps a shortcut on screen for a query
  // like "black wallet" that no category name contains outright.
  const phraseCategories = allCategories.filter((category) =>
    phrase.test(category.name),
  );
  const categories = phraseCategories.length
    ? phraseCategories
    : allCategories.filter((category) =>
        tokens.some((token) => tokenPattern(token).test(category.name)),
      );

  return { filter, categories, colorFamilies };
}

export interface PublicProductQuery {
  q?: string;
  categorySlug?: string;
  sort?: SortOption;
  page?: number;
}

export interface PublicProductListResult {
  products: PublicProduct[];
  total: number;
  page: number;
  totalPages: number;
}

const EMPTY_RESULT: PublicProductListResult = {
  products: [],
  total: 0,
  page: 1,
  totalPages: 1,
};

/**
 * One page of the public collection.
 *
 * Browsing — no search text — is cached; free-text search is not. Browsing is
 * the bulk of the traffic (/collection itself, "Discover More", the homepage
 * drop) and has a small, bounded set of keys: category × sort × page. Search
 * text is unbounded, and every distinct cache entry is a Workers KV write
 * against a free-tier budget of 1,000 a day, so caching it would spend that
 * budget on one-off queries nobody repeats.
 */
export async function getPublicProducts({
  q,
  categorySlug,
  sort = DEFAULT_SORT,
  page = 1,
}: PublicProductQuery): Promise<PublicProductListResult> {
  const search = q?.trim() || undefined;
  const slug = categorySlug?.trim() || undefined;
  if (search) return queryPublicProducts(search, slug, sort, page);
  return getBrowsePage(slug, sort, page);
}

/**
 * The cached browse grid.
 *
 * Tagged with CATALOGUE_TAG, which every admin product write, settings save
 * and category write already invalidates — so edits, publishing, archiving and
 * restocks done in the admin show up straight away.
 *
 * Orders are handled differently, because stock moves on every one of them and
 * each invalidation costs a KV write plus a refill per cached key. The grid
 * only shows stock as "Sold out", so `placeOrder` invalidates the tag only
 * when an order takes a colourway to zero, and cancel / return / the draft
 * sweep only when they bring one back from zero (see
 * `revalidateSoldOutBadges`). An exact count that drifts in between is
 * harmless: the card uses it only to cap the cart stepper, and `placeOrder`'s
 * guarded decrement re-checks the live figure anyway.
 *
 * `days` is therefore just a backstop for writes made outside the app.
 */
async function getBrowsePage(
  slug: string | undefined,
  sort: SortOption,
  page: number,
): Promise<PublicProductListResult> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("days");

  return queryPublicProducts(undefined, slug, sort, page);
}

async function queryPublicProducts(
  search: string | undefined,
  slug: string | undefined,
  sort: SortOption,
  page: number,
): Promise<PublicProductListResult> {
  await connectDB();

  // Phase 1. These two read different collections and neither needs the
  // other's answer, so they go out together. Sequentially they were two full
  // round trips to Atlas before the product query had even been built, which
  // on a cross-region cluster is the difference between a fast page and a
  // visibly slow one.
  const [searchMatch, categoryId] = await Promise.all([
    search ? matchSearch(search) : null,
    slug ? resolveCategoryId(slug) : null,
  ]);

  const filter: QueryFilter<IProduct> = { status: "Published" };
  if (searchMatch) Object.assign(filter, searchMatch.filter);

  if (slug) {
    // An unknown slug matches nothing, rather than silently showing everything.
    if (!categoryId) return EMPTY_RESULT;
    filter.category = categoryId;
  }

  const requestedPage = Math.max(1, page);
  const order = SORT_MAP[sort] ?? SORT_MAP[DEFAULT_SORT];

  // Phase 2. The count and the page itself also run together. The old order
  // made the find wait on the count purely to clamp an out-of-range `page`,
  // which costs every well-formed request a round trip to protect against a
  // hand-edited URL. Page 1 — the only page this route renders on the server —
  // is in range by definition, and any later page the UI can reach came from a
  // totalPages the client was already handed.
  const [total, requestedProducts] = await Promise.all([
    Product.countDocuments(filter),
    findLeanProducts(filter, {
      sort: order,
      skip: (requestedPage - 1) * PRODUCTS_PER_PAGE,
      limit: PRODUCTS_PER_PAGE,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PRODUCTS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);

  // Only the overflow case pays for a second query, and it re-reads exactly
  // what the sequential version would have fetched in the first place.
  const products =
    currentPage === requestedPage
      ? requestedProducts
      : await findLeanProducts(filter, {
          sort: order,
          skip: (currentPage - 1) * PRODUCTS_PER_PAGE,
          limit: PRODUCTS_PER_PAGE,
        });

  return {
    products: products.map(toPublicProduct),
    total,
    page: currentPage,
    totalPages,
  };
}

const EMPTY_SUGGESTIONS: Omit<SuggestionsResult, "q"> = {
  products: [],
  categories: [],
  total: 0,
  colorFamilies: [],
};

/**
 * Backs the predictive search panel. Runs on the same `matchSearch` filter as
 * the grid, and honours the category filter the grid is currently under, so the
 * "See all N results" count is the number the shopper actually lands on after
 * submitting.
 *
 * The category *rows* deliberately stay unfiltered: they switch the filter
 * rather than sit inside it, so they're the way out when the active category
 * has no match for what was typed.
 */
export async function getProductSuggestions({
  q,
  categorySlug,
}: {
  q: string;
  categorySlug?: string;
}): Promise<SuggestionsResult> {
  const search = q.trim();
  if (search.length < SEARCH_MIN_CHARS) {
    return { q: search, ...EMPTY_SUGGESTIONS };
  }

  await connectDB();

  const {
    filter: searchFilter,
    categories,
    colorFamilies,
  } = await matchSearch(search);
  const categorySuggestions = categories
    .slice(0, CATEGORY_SUGGESTION_LIMIT)
    .map(({ name, slug }): CategorySuggestion => ({ name, slug }));

  const filter: QueryFilter<IProduct> = {
    status: "Published",
    ...searchFilter,
  };

  if (categorySlug?.trim()) {
    const categoryId = await resolveCategoryId(categorySlug);
    // Same rule as getPublicProducts: an unknown slug matches nothing rather
    // than quietly widening to everything.
    if (!categoryId) {
      return {
        q: search,
        ...EMPTY_SUGGESTIONS,
        categories: categorySuggestions,
        colorFamilies,
      };
    }
    filter.category = categoryId;
  }

  // No `populate` and a narrow `select`, unlike findLeanProducts: a suggestion
  // row draws a thumb, a name and a price, so anything else is a wasted read.
  // The thumb has to come through `variants` — there is no product-level image
  // any more — but only the first colourway's first photo is ever shown.
  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort(SORT_MAP[DEFAULT_SORT])
      .limit(SUGGESTION_LIMIT)
      .select("slug name price variants.color variants.hex variants.images")
      .lean<LeanSuggestion[]>(),
    Product.countDocuments(filter),
  ]);

  const tokens = searchTokens(search);

  return {
    q: search,
    products: products.map((product) => ({
      slug: product.slug,
      name: product.name,
      price: product.price,
      thumbnail: product.variants?.[0]?.images?.[0]?.url,
      matchedColor: matchedColorFor(product, tokens, colorFamilies),
    })),
    categories: categorySuggestions,
    total,
    colorFamilies,
  };
}

/**
 * Which colourway made this row a match, if a colourway is what did it.
 *
 * A shopper who types "yellow" and is handed "Flame Bifold — Croc" has no way
 * to tell a good result from a broken search: nothing on the row says yellow.
 * Returning the swatch lets the panel show it, which is the difference between
 * search that looks clever and search that looks wrong.
 *
 * Name before hex, because the more specific reason is the better explanation
 * — someone who typed "citron" should see Citron highlighted rather than
 * whichever yellow happens to sit first in the array.
 */
function matchedColorFor(
  product: LeanSuggestion,
  tokens: string[],
  colorFamilies: ColorFamily[],
): { color: string; hex: string } | undefined {
  const variants = (product.variants ?? []).filter(
    (variant): variant is { color: string; hex: string } =>
      typeof variant.color === "string" && typeof variant.hex === "string",
  );
  if (!variants.length) return undefined;

  for (const token of tokens) {
    const pattern = new RegExp(escapeRegex(token), "i");
    const named = variants.find((variant) => pattern.test(variant.color));
    if (named) return { color: named.color, hex: named.hex };
  }

  if (!colorFamilies.length) return undefined;

  const byFamily = variants.find((variant) =>
    hexFamilies(variant.hex).some((family) => colorFamilies.includes(family)),
  );
  return byFamily ? { color: byFamily.color, hex: byFamily.hex } : undefined;
}

/**
 * The homepage featured strip. `featured` is an explicit admin flag on the
 * product (see models/Product.ts), so this is a real query — an admin
 * unpublishing or unflagging a piece takes it off the front page, and the
 * strip is empty until someone flags something rather than falling back to
 * "newest" and pretending to be curated.
 *
 * Ordered newest-first: there is no per-product sort key, so the most recent
 * addition to the selection leads. Reordering the strip by hand would need a
 * `featuredOrder` field, which nothing has asked for yet.
 */
export async function getFeaturedProducts(
  limit: number = FEATURED_LIMIT,
): Promise<PublicProduct[]> {
  "use cache";
  // Keeps the homepage a fully prerendered page under Cache Components. Without
  // this the single query below would make `/` dynamic — a database round trip
  // on the most-visited route on the site, for data that changes when an admin
  // ticks a checkbox.
  cacheTag(FEATURED_PRODUCTS_TAG);
  cacheLife("days");

  await connectDB();

  const products = await findLeanProducts(
    { status: "Published", featured: true },
    { sort: { createdAt: -1, _id: -1 }, limit },
  );

  return products.map(toPublicProduct);
}

export interface RelatedProductQuery {
  /** The product being viewed — excluded from its own suggestions. */
  productId: string;
  price: number;
  limit?: number;
}

/**
 * Pieces nearest in price to the one being viewed, regardless of category.
 * Two bounded queries (one on each side of the price) beat scanning the whole
 * catalogue and sorting the distance in memory.
 *
 * Cached on its own, under the same tag and lifetime as the browse pages. The
 * product page's `use cache` entry already covers this when it hits, but on a
 * miss (every deploy starts cold, since keys carry the build id) this was the
 * only uncached query left on the page. That forced a fresh Atlas connection
 * per cold product view, roughly 0.5 s of wall time and 40-130 ms of CPU on the
 * Free plan's 10 ms budget. Admin writes and sold-out changes revalidate
 * CATALOGUE_TAG, so the Sold out badges here stay as current as the grid.
 */
export async function getRelatedProducts({
  productId,
  price,
  limit = 8,
}: RelatedProductQuery): Promise<PublicProduct[]> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("days");

  if (!Types.ObjectId.isValid(productId)) return [];

  await connectDB();

  const base: QueryFilter<IProduct> = {
    status: "Published",
    _id: { $ne: new Types.ObjectId(productId) },
  };

  const [atOrAbove, below] = await Promise.all([
    findLeanProducts(
      { ...base, price: { $gte: price } },
      { sort: { price: 1, createdAt: -1, _id: 1 }, limit },
    ),
    findLeanProducts(
      { ...base, price: { $lt: price } },
      { sort: { price: -1, createdAt: -1, _id: 1 }, limit },
    ),
  ]);

  return [...atOrAbove, ...below]
    .sort((a, b) => {
      const distance = Math.abs(a.price - price) - Math.abs(b.price - price);
      if (distance !== 0) return distance;
      // Same distance (a tie above and below, or identical prices): newest wins.
      return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
    })
    .slice(0, limit)
    .map(toPublicProduct);
}

/**
 * Looks up a single product for the storefront detail page. Returns null for
 * anything not Published, so a Draft or Archived slug 404s instead of leaking.
 *
 * Cached rather than wrapped in React's `cache`. The old wrapper existed
 * because both `generateMetadata` and the page body call this, and Next
 * dedupes `fetch` but not arbitrary async functions — two identical round
 * trips per product view otherwise. `use cache` subsumes that: it dedupes
 * within a render *and* across requests, which React's `cache` never did.
 *
 * It is also what makes the route prerenderable at all. Mongoose stamps
 * `new Date()` internally, and reading the clock in a Server Component before
 * any uncached data is not allowed under Cache Components — `generateMetadata`
 * is a separate entry point, so the page's own `use cache` does not cover it.
 *
 * Tags and lifetime match the page body's deliberately: metadata and content
 * going stale at different rates would let a shared link show one title while
 * the page rendered another. Kept for days because nothing here can change
 * without a write that expires it: `productTag` on any order, restock or admin
 * edit of this piece, CATALOGUE_TAG for category renames and sold-out changes.
 *
 * A miss (unknown or unpublished slug) is cached too, under CATALOGUE_TAG
 * only, so a bot probing random slugs pays one lookup per slug rather than one
 * per request. Publishing a piece revalidates that tag, which is what lets a
 * slug that 404'd earlier start resolving.
 */
export async function getPublicProductBySlug(
  slug: string,
): Promise<ProductDetail | null> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("days");

  const normalised = slug.trim().toLowerCase();
  if (!normalised) return null;

  await connectDB();

  // Not filtered on status in the query, so a Draft or Archived piece still
  // tags this entry with its id: publishing it from the admin then expires
  // the cached 404 at once, instead of serving it until the catalogue-wide
  // revalidation catches up. The slug is unique, so it is the same one-row
  // index lookup either way.
  const product = await Product.findOne({ slug: normalised })
    .populate<{ category: PopulatedCategory }>("category", "name")
    .lean<LeanProduct | null>();

  if (!product) return null;

  // Tagged once the id is known: it is the key every write path holds.
  cacheTag(productTag(String(product._id)));
  return product.status === "Published" ? toProductDetail(product) : null;
}

export interface SitemapProduct {
  slug: string;
  /** Feeds `lastModified`; absent on documents written before `timestamps`. */
  updatedAt?: Date;
}

/**
 * Every product `app/sitemap.ts` is allowed to advertise.
 *
 * The `status: "Published"` filter is the whole point: a Draft or an Archived
 * slug 404s on the storefront (see getPublicProductBySlug), so listing one in
 * the sitemap is an explicit invitation for Google to crawl a dead URL and
 * report the site as serving soft 404s. Any change to what "live" means has to
 * land here as well as in the query helpers above.
 *
 * Cached rather than read per request for the same reason getFeaturedProducts
 * is: under Cache Components a metadata route is prerendered unless something
 * in it reaches for uncached data, and a sitemap nobody but a crawler reads is
 * not worth a round trip to Atlas on every hit. A day is the right staleness —
 * `CATALOGUE_TAG` is invalidated by the admin product actions, so publishing a
 * piece puts it in the sitemap immediately rather than tomorrow.
 */
export async function getSitemapProducts(
  limit: number = SITEMAP_LIMIT,
): Promise<SitemapProduct[]> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("days");

  await connectDB();

  const products = await Product.find({ status: "Published" })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(limit)
    .select("slug updatedAt")
    .lean<{ slug: string; updatedAt?: Date }[]>();

  // Rebuilt field by field rather than returned as-is: `lean()` still hands
  // back `_id` as an ObjectId, and a `use cache` boundary serializes what
  // crosses it — an ObjectId throws there. Dates survive; ObjectIds do not.
  return products.map(({ slug, updatedAt }) => ({ slug, updatedAt }));
}

/**
 * A slug that `slugify` can never produce — it strips every non-alphanumeric
 * run down to a dash, so nothing with an underscore is reachable — used to keep
 * `generateStaticParams` non-empty when the catalogue has no published pieces.
 */
export const NO_PREBUILDABLE_SLUG = "__no_published_products__";

/**
 * Slugs to prerender at build time, newest first.
 *
 * The product route used to hand back an empty array so the build never needed
 * a database — but the homepage already queries `getFeaturedProducts` during
 * prerender, so that property was spent before this was reached. What it cost
 * was real: with nothing prebuilt, the first visitor to *every* product paid a
 * cold render plus a round trip to Atlas, and on a catalogue this size that is
 * most visitors.
 *
 * Bounded rather than exhaustive. Prerendering the whole catalogue would make
 * build time grow with the shop, and `dynamicParams` is left at its default so
 * anything past this limit still renders on first request and is cached from
 * then on — the same behaviour every product had before, now only for the tail.
 *
 * Never returns an empty array. Under Cache Components a `generateStaticParams`
 * that yields nothing is a hard build failure (`EmptyGenerateStaticParamsError`,
 * E898) rather than a fallback to on-demand rendering, so an unseeded catalogue
 * would take the build down. The sentinel stands in for "nothing to prebuild":
 * it prerenders as a 404 and, with `dynamicParams` at its default, changes
 * nothing for any real slug.
 *
 * Deliberately does NOT swallow a connection error. It used to, on the theory
 * that a sleeping cluster should degrade the build rather than break it — but
 * that theory was already false (`getFeaturedProducts` on the homepage throws
 * on the same dead connection), and under Cache Components the swallow turned a
 * plain `MongooseServerSelectionError` into an opaque complaint about
 * `generateStaticParams`. If Atlas is unreachable at build time — usually
 * Network Access missing `0.0.0.0/0`, see docs/archive/CLIENT-HANDOVER.md — the build
 * should say exactly that.
 */
export async function getPrebuildableProductSlugs(
  limit: number = PRERENDER_LIMIT,
): Promise<string[]> {
  await connectDB();

  const products = await Product.find({ status: "Published" })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .select("slug")
    .lean<{ slug: string }[]>();

  if (products.length === 0) return [NO_PREBUILDABLE_SLUG];

  return products.map((product) => product.slug);
}
