import { updateTag } from "next/cache";
import { productTag } from "@/features/products/lib/constants";

/**
 * Expire the cached storefront page of every product given, so the next view
 * of each renders from the database instead of from KV.
 *
 * `updateTag`, not `revalidateTag(…, "max")`: the page carries a stock count,
 * and stale-while-revalidate would show the next visitor (often the shopper
 * who just ordered, or the admin who just saved) the old number once more. It
 * is also why this may only be called from a Server Action — every caller is
 * one (placeOrder, the admin order and product actions).
 *
 * Ids are de-duplicated, so an order with two colourways of one piece costs one
 * KV write rather than two. That matters: each tag is one write against the
 * Workers KV free tier of 1,000 a day, so pass only the products whose stock or
 * fields actually changed.
 */
export function expireProductPages(productIds: Iterable<unknown>) {
  for (const id of new Set([...productIds].map(String))) {
    updateTag(productTag(id));
  }
}
