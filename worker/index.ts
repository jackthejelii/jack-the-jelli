/**
 * Cloudflare Worker entry. Hands every request to vinext unchanged, but inside
 * a fresh database scope (lib/db.ts): a Worker may not reuse a socket opened
 * for another request, so each request opens its own MongoDB connection on its
 * first query, and closes it once the request is completely finished.
 *
 * Everything renders through this one entrypoint (vite.config.ts uses the KV
 * cache only, with no separate cached-response entrypoints), so wrapping
 * `fetch` covers every page, Server Action and route handler.
 */
import vinext from "vinext/server/fetch-handler";
import { closeDbScope, createDbScope, runInDbScope } from "../lib/db";
import { setWorkerEnv } from "../lib/worker-env";

/** The slice of Workers' ExecutionContext this file relies on. */
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

type FetchHandler = {
  fetch(
    request: Request,
    env: unknown,
    ctx: ExecutionContext,
  ): Promise<Response>;
};

const handler = vinext as unknown as FetchHandler;

/**
 * The same context with `waitUntil` tapped, so this file knows about every
 * piece of background work vinext schedules for the request — a
 * stale-while-revalidate refill of a `"use cache"` entry, a KV write — which
 * can still be querying the database after the response has gone out.
 *
 * A Proxy rather than a copy: ExecutionContext's methods are native and only
 * work with the real object as `this`, and vinext reads other properties off
 * the context it is given.
 */
function trackWaitUntil(ctx: ExecutionContext, tracked: Promise<unknown>[]) {
  return new Proxy(ctx, {
    get(target, property) {
      if (property === "waitUntil") {
        return (promise: Promise<unknown>) => {
          tracked.push(promise);
          target.waitUntil(promise);
        };
      }
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/** Resolves once every tracked promise — including ones added meanwhile — has settled. */
async function settleAll(tracked: Promise<unknown>[]) {
  let settled = 0;
  while (settled < tracked.length) {
    const batch = tracked.slice(settled);
    settled = tracked.length;
    await Promise.allSettled(batch);
  }
}

export default {
  ...handler,
  async fetch(request: Request, env: unknown, ctx: ExecutionContext) {
    // The rate limiters are bindings, reachable only through `env`.
    setWorkerEnv(env);
    const scope = createDbScope();
    const background: Promise<unknown>[] = [];

    return runInDbScope(scope, async () => {
      // Closing waits for the body (when it streams) and for every waitUntil
      // promise, then drops the connection. Registered with the *real*
      // context, so it is not itself one of the promises it waits on.
      const closeWhenDone = (body: Promise<unknown>) =>
        ctx.waitUntil(
          body
            .then(() => settleAll(background))
            .finally(() => closeDbScope(scope)),
        );

      let response: Response;
      try {
        response = await handler.fetch(
          request,
          env,
          trackWaitUntil(ctx, background),
        );
      } catch (error) {
        closeWhenDone(Promise.resolve());
        throw error;
      }

      // Nothing left to render: no body, or one whose length was known up
      // front (a cache hit, a static asset), so it was finished before the
      // headers were written. Leaving these untouched also keeps their
      // Content-Length, which range requests on the showreel depend on.
      if (!response.body || response.headers.has("content-length")) {
        closeWhenDone(Promise.resolve());
        return response;
      }

      // A streamed render keeps running — and querying — after this returns,
      // so the connection must outlive the response object and only close
      // once the last chunk has been handed on (or the client went away).
      const { readable, writable } = new TransformStream();
      closeWhenDone(response.body.pipeTo(writable).catch(() => {}));
      return new Response(readable, response);
    });
  },
} satisfies FetchHandler;
