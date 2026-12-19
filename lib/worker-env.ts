/**
 * A Worker binding, for server code that needs one process.env can't carry
 * (it holds strings only): the rate limiters in lib/rate-limit.ts.
 *
 * Read through `cloudflare:workers`, the way vinext documents for server
 * components, route handlers and Server Actions. Those run in vinext's RSC
 * environment, which does not see the `env` handed to worker/index.ts, so
 * stashing that object for them does not work (tried on the preview: the
 * limiters silently fell back to counting in memory).
 *
 * Imported lazily and ignored by the bundlers, because `cloudflare:workers`
 * only exists inside workerd: under `next dev` and `next build` the import
 * fails and this returns undefined, so callers fall back.
 */
export async function getWorkerBinding(name: string): Promise<unknown> {
  try {
    const workers = (await import(
      /* webpackIgnore: true */ /* turbopackIgnore: true */ /* @vite-ignore */
      "cloudflare:workers"
    )) as { env?: Record<string, unknown> };
    return workers.env?.[name];
  } catch {
    return undefined;
  }
}
