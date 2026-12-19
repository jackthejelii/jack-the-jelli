import { headers } from "next/headers";
import { getWorkerBinding } from "@/lib/worker-env";

/**
 * Best-effort brute-force / abuse brake for the public Server Actions.
 *
 * In-process by design: each limiter closes over its own Map, so counts are
 * per server instance and reset on redeploy — which is exactly the tradeoff
 * the zero-cost constraint buys. No Redis, no upstream rate-limit service. It
 * won't stop a distributed attacker, but it does stop the realistic one (a
 * script from one address), and it is never the only defence on a route.
 *
 * Lives here rather than in either action file because a `"use server"` module
 * may only export async functions.
 */
export function createRateLimiter({
  windowMs,
  max,
}: {
  windowMs: number;
  max: number;
}): (key: string) => boolean {
  const attempts = new Map<string, number[]>();
  let nextSweep = Date.now() + windowMs;

  /**
   * Reports whether this key has already spent its window, recording the
   * attempt only when it is let through. Not recording rejections is what
   * makes the "wait a minute" copy true: a blocked caller recovers a window
   * after their last *accepted* attempt rather than their last retry, so a
   * customer refreshing checkout — or anyone sharing one carrier-grade-NAT
   * address with them — can't hold themselves locked out. It also caps each
   * key at `max` timestamps, so a script can't make the limiter more
   * expensive by hammering it harder.
   */
  return function rateLimited(key: string): boolean {
    const now = Date.now();
    const recent = (attempts.get(key) ?? []).filter(
      (stamp) => now - stamp < windowMs,
    );
    const allowed = recent.length < max;
    if (allowed) recent.push(now);
    attempts.set(key, recent);

    // Sweep on a cadence rather than on map size: a size threshold that stays
    // exceeded turns every request into a full scan that frees nothing. Runs
    // after this key is recorded, so the entry just written is never the one
    // collected.
    if (now >= nextSweep) {
      nextSweep = now + windowMs;
      for (const [id, stamps] of attempts) {
        if (stamps.every((stamp) => now - stamp >= windowMs))
          attempts.delete(id);
      }
    }

    return !allowed;
  };
}

/** The slice of a Workers Rate Limiting binding this file uses. */
interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

async function rateLimitBinding(
  name: string,
): Promise<RateLimitBinding | undefined> {
  const binding = (await getWorkerBinding(name)) as
    RateLimitBinding | undefined;
  return typeof binding?.limit === "function" ? binding : undefined;
}

/**
 * The limiter for the public Server Actions. On Cloudflare it is the Workers
 * Rate Limiting binding named here, whose count is shared by every copy of the
 * Worker in a Cloudflare location. The in-memory limiter above is not: each
 * short-lived copy keeps its own Map, so on Workers it never reached its limit
 * (24 wrong coupon codes in a minute all went through on the preview).
 *
 * The limit itself is set on the binding in cloudflare.config.ts, always over
 * 60 seconds. `max` here only drives the in-memory fallback used where there is
 * no binding (`next dev`, `next build`); keep the two equal.
 *
 * Approximate by design: counts sync between Worker copies in the background,
 * so a burst can slip a few past the limit. Fine for slowing a script down. If
 * the binding itself errors, the request is let through rather than refusing a
 * customer: every route behind this has its own validation as well.
 */
export function createSharedRateLimiter({
  binding,
  max,
}: {
  binding: string;
  max: number;
}): (key: string) => Promise<boolean> {
  const fallback = createRateLimiter({ windowMs: 60_000, max });
  let warnedFallback = false;

  return async function rateLimited(key: string): Promise<boolean> {
    const limiter = await rateLimitBinding(binding);
    if (!limiter) {
      // Expected under `next dev`. In a production build it means the binding
      // is missing, and the in-memory count does nothing on Workers: say so
      // once per Worker copy instead of failing quietly.
      if (!warnedFallback && process.env.NODE_ENV === "production") {
        warnedFallback = true;
        console.warn(
          `rate limiter ${binding} has no binding; counting in memory`,
        );
      }
      return fallback(key);
    }
    try {
      const { success } = await limiter.limit({ key });
      // TEMP diagnostic for the preview test; remove before production.
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(key),
      );
      const fingerprint = [...new Uint8Array(digest).slice(0, 3)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const hasCf = (await headers()).has("cf-connecting-ip");
      console.log(
        `[ratelimit-debug] ${binding} success=${success} key=${fingerprint} cf=${hasCf} len=${key.length}`,
      );
      return !success;
    } catch (error) {
      console.error(`rate limiter ${binding} failed`, error);
      return false;
    }
  };
}

/**
 * The bucket a request is counted against. Cloudflare sets cf-connecting-ip
 * itself, so a visitor can't forge it to get a fresh bucket; the others are for
 * running anywhere else. Behind no proxy (local dev) every
 * caller collapses into "unknown" and shares one bucket — acceptable for a
 * best-effort brake.
 */
export async function clientKey(): Promise<string> {
  const headerList = await headers();
  return (
    headerList.get("cf-connecting-ip") ??
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headerList.get("x-real-ip") ??
    "unknown"
  );
}
