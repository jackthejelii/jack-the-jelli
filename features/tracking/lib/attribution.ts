import {
  ATTRIBUTION_KEY,
  ATTRIBUTION_MAX_LENGTH,
  type Attribution,
} from "@/features/tracking/lib/constants";

// First-party campaign attribution (marketing/tracking-plan.md §3). Browser
// only: everything here reads or writes localStorage, and every entry point
// gives up quietly when storage is missing or full — attribution is a nice to
// have and must never break a page or an order.
//
// Model: last non-direct touch, 30 days. A landing that carries any utm_*,
// fbclid or gclid replaces what was stored; a visit without them leaves it
// alone, so a customer who clicks an ad and comes back by typing the address
// still credits the ad.

const TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** URL parameter → Attribution field. */
const PARAMS = [
  ["utm_source", "source"],
  ["utm_medium", "medium"],
  ["utm_campaign", "campaign"],
  ["utm_content", "content"],
  ["utm_term", "term"],
  ["fbclid", "fbclid"],
  ["gclid", "gclid"],
] as const;

type Stored = Attribution & { expiresAt: number };

function clip(value: string): string | undefined {
  const trimmed = value.trim().slice(0, ATTRIBUTION_MAX_LENGTH);
  return trimmed.length > 0 ? trimmed : undefined;
}

/** The referring site's host, or undefined for same-site and unreadable referrers. */
function referrerHost(referrer: string, current: URL): string | undefined {
  if (!referrer) return undefined;
  try {
    const ref = new URL(referrer);
    if (ref.origin === current.origin) return undefined;
    return clip(ref.hostname);
  } catch {
    return undefined;
  }
}

/**
 * Records the campaign tags on `url` if it carries any. `referrer` is
 * `document.referrer`; only its host is kept, and only when it is another site.
 */
export function captureAttribution(url: string, referrer: string): void {
  try {
    const current = new URL(url);
    const next: Attribution = {};
    let tagged = false;

    for (const [param, field] of PARAMS) {
      const raw = current.searchParams.get(param);
      const value = raw === null ? undefined : clip(raw);
      if (value) {
        next[field] = value;
        tagged = true;
      }
    }

    if (!tagged) return;

    // Path only: a query string can carry anything, including tokens.
    next.landingPage = clip(current.pathname);
    next.referrer = referrerHost(referrer, current);
    const now = Date.now();
    next.capturedAt = new Date(now).toISOString();

    const stored: Stored = { ...next, expiresAt: now + TTL_MS };
    window.localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(stored));
  } catch {
    // Storage disabled, quota full, or a URL the browser itself couldn't
    // parse — nothing to record.
  }
}

/** The stored attribution, or null if there is none or it has expired. */
export function readAttribution(): Attribution | null {
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const stored = parsed as Partial<Stored>;
    if (typeof stored.expiresAt !== "number" || stored.expiresAt < Date.now()) {
      window.localStorage.removeItem(ATTRIBUTION_KEY);
      return null;
    }

    const result: Attribution = {};
    for (const field of [
      "source",
      "medium",
      "campaign",
      "content",
      "term",
      "fbclid",
      "gclid",
      "landingPage",
      "referrer",
      "capturedAt",
    ] as const) {
      const value = stored[field];
      if (typeof value === "string" && value.length > 0) {
        result[field] = value.slice(0, ATTRIBUTION_MAX_LENGTH);
      }
    }
    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}
