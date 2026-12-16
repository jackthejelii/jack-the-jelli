// Script loaders for the Meta Pixel and GA4 (marketing/tracking-plan.md §4).
// Browser only. Each injects its vendor script at most once per document, and
// each defines the vendor's command queue synchronously first, so events sent
// before the script has downloaded are queued, not lost.
//
// Only features/tracking/lib/track.ts calls these. Nothing else in the app may
// touch `fbq`, `gtag` or `dataLayer`.

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
  disablePushState?: boolean;
  allowDuplicatePageViews?: boolean;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

let ga4Loaded = false;
let metaLoaded = false;

function injectScript(src: string): void {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

/**
 * gtag.js with automatic page views off: page_view is sent by hand from the
 * one route listener in TrackingRoot, so client-side navigations are counted
 * once each with the right title. `debug_mode` routes events to DebugView.
 *
 * `send_page_view: false` must be `set` before `config`, not only passed to
 * it: gtag.js sends its own page_view as it starts up and ignores the flag on
 * `config` (observed 2026-12-16). `initialFields` (trimmed page_location and
 * page_referrer) go in the same call, so that nothing gtag sends on its own
 * can carry the raw URL.
 */
export function loadGa4(
  measurementId: string,
  debug: boolean,
  initialFields: { page_location: string; page_referrer: string },
): void {
  if (ga4Loaded) return;
  ga4Loaded = true;

  window.dataLayer = window.dataLayer ?? [];
  if (!window.gtag) {
    // gtag.js reads `arguments` objects off the dataLayer, not arrays — this
    // is Google's own snippet, so it keeps `arguments` deliberately.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }

  injectScript(
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`,
  );
  window.gtag("set", { ...initialFields, send_page_view: false });
  window.gtag("js", new Date());
  window.gtag("config", measurementId, {
    send_page_view: false,
    ...(debug ? { debug_mode: true } : {}),
  });
}

/**
 * Meta's base snippet, minus its automatic behaviour. TrackingRoot sends the
 * one PageView per route itself, so the Pixel's own SPA handling is off:
 *
 * - `disablePushState` stops fbevents wrapping pushState/replaceState and
 *   sending its own PageView (full, untrimmed URL, excluded paths included)
 *   on every history change.
 * - `allowDuplicatePageViews` is needed because of that. fbevents remembers
 *   each pixel that has sent a PageView on this document and silently drops
 *   every later `track PageView`; only its own history handler bypasses that
 *   check. Without this flag, client-side navigations send no PageView at all.
 *   It is read off `fbq` itself (the `this` our stub passes to callMethod).
 *
 * `autoConfig` off stops automatic button-click and page-metadata events. No
 * advanced matching: nothing personal is passed to `init`.
 */
export function loadMetaPixel(pixelId: string): void {
  if (metaLoaded) return;
  metaLoaded = true;

  if (!window.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    } as Fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = fbq;
    if (!window._fbq) window._fbq = fbq;
    injectScript("https://connect.facebook.net/en_US/fbevents.js");
  }

  window.fbq.disablePushState = true;
  window.fbq.allowDuplicatePageViews = true;
  window.fbq("set", "autoConfig", false, pixelId);
  window.fbq("init", pixelId);
}
