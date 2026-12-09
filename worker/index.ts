/**
 * Cloudflare Worker entry. Hands every request to vinext unchanged, but inside
 * a fresh database scope (lib/db.ts): a Worker may not reuse a socket opened
 * for another request, so each request opens its own MongoDB connection on its
 * first query, and the connection goes away with the request.
 *
 * Everything renders through this one entrypoint (vite.config.ts uses the KV
 * cache only, with no separate cached-response entrypoints), so wrapping
 * `fetch` covers every page, Server Action and route handler.
 */
import vinext from "vinext/server/fetch-handler";
import { runInDbScope } from "../lib/db";

type FetchHandler = {
  fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>;
};

const handler = vinext as unknown as FetchHandler;

export default {
  ...handler,
  fetch(request: Request, env: unknown, ctx: unknown) {
    return runInDbScope(() => handler.fetch(request, env, ctx));
  },
} satisfies FetchHandler;
