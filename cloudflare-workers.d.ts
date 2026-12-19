/**
 * The one piece of workerd's `cloudflare:workers` module this app uses, read
 * by lib/worker-env.ts. The module exists only inside a Worker, and the
 * generated types in .cloudflare/types (git-ignored) don't declare it, so
 * `tsc` and `next build` need this to type-check the import.
 */
declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
}
