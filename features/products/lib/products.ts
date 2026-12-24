import { cacheLife, cacheTag } from "next/cache";
import { Types, type QueryFilter } from "mongoose";
import { connectDB } from "@/lib/db";
import { foldStyledText } from "@/lib/text";
import { Product, type IProduct } from "@/models";
import {
  CATALOGUE_TAG,
  FEATURED_LIMIT,
  FEATURED_PRODUCTS_TAG,
  PRERENDER_LIMIT,
  SITEMAP_LIMIT,
  productTag,
} from "@/features/products/lib/constants";
import type {
  CatalogueProduct,
  Product as PublicProduct,
  ProductDetail,
} from "@/features/products/lib/types";

// Server-only: pulls in Mongoose. Returns plain, serializable objects since
// Mongoose docs don't cross the server/client boundary (§6.3).

type PopulatedCategory = {
  _id: Types.ObjectId;
  name: string;
  slug?: string;
} | null;

/** A lean product with its category ref resolved by populate. */
type LeanProduct = Omit<IProduct, "category"> & {
  _id: Types.ObjectId;
  category: PopulatedCategory;
};

/** The one place the populate/lean incantation lives. */
function findLeanProducts(
  filter: QueryFilter<IProduct>,
  { sort, limit }: { sort: Record<string, 1 | -1>; limit: number },
): Promise<LeanProduct[]> {
  return Product.find(filter)
    .sort(sort)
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
    preordersEnabled: product.preordersEnabled !== false,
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
    preordersEnabled: product.preordersEnabled !== false,
  };
}

/**
 * Every published piece, newest first, with the text the search reads. The
 * collection sends it to the browser, which searches, sorts and pages it
 * there (catalogue-search.ts): doing that on the Worker ran past its CPU limit.
 *
 * One cache entry for the whole catalogue, whatever the shopper filters by.
 * Tagged with CATALOGUE_TAG, which every admin product write, settings save
 * and category write already invalidates, so edits, publishing, archiving and
 * restocks done in the admin show up straight away.
 *
 * Orders are handled differently, because stock moves on every one of them and
 * each invalidation costs a KV write plus a refill. The grid only shows stock
 * as "Sold out", so `placeOrder` invalidates the tag only when an order takes a
 * colourway to zero, and cancel / return / the draft sweep only when they bring
 * one back from zero (see `revalidateSoldOutBadges`). An exact count that
 * drifts in between is harmless: the card uses it only to cap the cart stepper,
 * and `placeOrder`'s guarded decrement re-checks the live figure anyway.
 *
 * `days` is therefore just a backstop for writes made outside the app.
 */
export async function getCatalogue(): Promise<CatalogueProduct[]> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("days");

  await connectDB();

  const products = await Product.find({ status: "Published" })
    .sort({ createdAt: -1, _id: -1 })
    .populate<{ category: PopulatedCategory }>("category", "name slug")
    .lean<LeanProduct[]>();

  return products.map((product) => ({
    ...toPublicProduct(product),
    categorySlug: product.category?.slug,
    description: product.description,
    // One string: a search word never contains a space, so it can't match
    // across the join.
    keywords: [product.material, ...(product.tags ?? [])]
      .filter(Boolean)
      .join("\n"),
  }));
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
 * For `generateMetadata` only. The page body calls `findPublicProduct` below
 * instead: its own cache entry already holds the result, and on a cold page
 * both callers would miss here and each write the same entry to KV, which
 * allows 1,000 writes a day. React's `cache` can't merge the two, because its
 * scope is isolated inside `use cache`.
 *
 * Caching is also what makes the route prerenderable at all. Mongoose stamps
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

  return findPublicProduct(slug);
}

/**
 * The uncached lookup behind `getPublicProductBySlug`. Call it only from inside
 * a `"use cache"` function: it tags the caller's entry with the product's id.
 */
export async function findPublicProduct(
  slug: string,
): Promise<ProductDetail | null> {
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
