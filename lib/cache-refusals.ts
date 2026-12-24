import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Lets a Server Action find out that Workers KV refused to expire a cached
 * page. The KV adapter (worker/kv-cache-adapter.ts) hides those failures so
 * they can't break an action that has already done its work, and records them
 * here instead.
 *
 * One list per request, opened by worker/index.ts. Under `next dev` there is
 * no list and no KV, so nothing is ever refused.
 */
const storage = new AsyncLocalStorage<Promise<boolean>[]>();

export function trackCacheRefusals<T>(fn: () => T): T {
  return storage.run([], fn);
}

/** `refused` resolves to true when the write failed. It must never reject. */
export function recordInvalidation(refused: Promise<boolean>): void {
  storage.getStore()?.push(refused);
}

/** Call after the action's last revalidateTag / revalidatePath / updateTag. */
export async function wasInvalidationRefused(): Promise<boolean> {
  return (await Promise.all(storage.getStore() ?? [])).includes(true);
}
