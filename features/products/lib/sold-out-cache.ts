import { revalidateTag } from "next/cache";
import {
  CATALOGUE_TAG,
  FEATURED_PRODUCTS_TAG,
} from "@/features/products/lib/constants";

/**
 * Expire the cached storefront grids that can show a "Sold out" badge: the
 * homepage featured strip and the collection / homepage-drop browse pages.
 *
 * Called by the order flows only when a colourway crosses zero — an order
 * taking the last unit, or a cancel / return / draft release bringing one back
 * — never on every stock movement. Each call costs Workers KV writes (a tag
 * marker each, then a refill per cached key on the next visit), against a free
 * tier of 1,000 writes a day; the badge is the only stock the grids show, so a
 * count that changes without crossing zero changes nothing on screen.
 */
export function revalidateSoldOutBadges() {
  revalidateTag(FEATURED_PRODUCTS_TAG, "max");
  revalidateTag(CATALOGUE_TAG, "max");
}
