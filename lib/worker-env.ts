/**
 * The Worker's `env`, for server code that needs a binding process.env can't
 * carry (it holds strings only): the rate limiters in lib/rate-limit.ts.
 *
 * worker/index.ts sets it at the start of every request. Kept on globalThis
 * under a registered symbol so it is found whichever copy of this module asks.
 * Has no imports, so the Worker entry pulls in nothing else by importing it.
 * Unset under `next dev` and `next build`, where there is no Worker.
 */
const WORKER_ENV = Symbol.for("jtj.workerEnv");

export function setWorkerEnv(env: unknown) {
  (globalThis as Record<symbol, unknown>)[WORKER_ENV] = env;
}

export function getWorkerBinding(name: string): unknown {
  const env = (globalThis as Record<symbol, unknown>)[WORKER_ENV] as
    Record<string, unknown> | undefined;
  return env?.[name];
}
