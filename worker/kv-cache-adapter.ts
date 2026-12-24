/**
 * vinext's Workers KV cache, except that a failed invalidation is logged
 * instead of thrown. Registered in vite.config.ts.
 *
 * KV refuses writes once the account passes its daily limit (1,000 on the free
 * plan, reset at 00:00 UTC). vinext waits for `revalidateTag`,
 * `revalidatePath` and `updateTag` after a Server Action has finished and turns
 * a rejection into an error response. By then the action has done its work, so
 * a customer whose order was saved and emailed would see a failure instead of
 * /checkout/success, and an admin save would look lost.
 *
 * The cost is that the entries concerned stay as they were until something else
 * expires them. `placeOrder` reads stock, prices and settings from the database,
 * so orders are unaffected, and admin actions warn the operator through
 * lib/cache-refusals.ts.
 */
import createKvDataCacheAdapter from "@vinext/cloudflare/cache/kv-data-adapter.runtime";
import { recordInvalidation } from "../lib/cache-refusals";

export default function createSafeKvCacheAdapter(
  args: Parameters<typeof createKvDataCacheAdapter>[0],
) {
  const handler = createKvDataCacheAdapter(args);
  const revalidateTag = handler.revalidateTag.bind(handler);

  handler.revalidateTag = async (tags, durations) => {
    const refused = revalidateTag(tags, durations).then(
      () => false,
      (error: unknown) => {
        console.error("[cache] invalidation failed; pages may be stale", {
          tags,
          error,
        });
        return true;
      },
    );
    // Before the first await, so it is recorded by the time the action asks.
    recordInvalidation(refused);
    await refused;
  };

  return handler;
}
