import {
  CURRENCY,
  DEBUG_KEY,
  PRODUCTION_HOST,
  PURCHASE_EVENT_NAME,
  purchaseEventId,
  purchaseValue,
} from "@/features/tracking/lib/constants";
import { loadGa4, loadMetaPixel } from "@/features/tracking/lib/loaders";

// The one place in the app that sends anything to Meta or Google Analytics
// (marketing/tracking-plan.md §4). Browser only; every export is a silent
// no-op on the server, when an ID is not configured, off the production host
// (unless localStorage `jtj_tracking_debug` is "1"), and on excluded paths.
//
// Never pass a name, phone number, email, address or any free text the
// customer typed into an event here. Product names and IDs only.

// Literal `process.env.NEXT_PUBLIC_*` reads: the build replaces exactly this
// text with the value, so never destructure process.env or index it.
const META_PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").trim();
const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? ""
).trim();

/**
 * Paths that never send anything: staff traffic, and pages whose URL carries a
 * one-time token (the Pixel reports the full URL). A new token-bearing route
 * must be added here.
 */
const EXCLUDED_PATHS = [
  "/admin",
  "/reset-password",
  "/verify-email",
  "/forgot-password",
];

/** Query parameters kept in the page_location sent to GA4. Everything else is dropped. */
const ALLOWED_PARAMS = new Set(["gclid", "fbclid", "order", "category"]);

function isExcludedPath(pathname: string): boolean {
  return EXCLUDED_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function isDebug(): boolean {
  try {
    return window.localStorage.getItem(DEBUG_KEY) === "1";
  } catch {
    return false;
  }
}

/** True when this page may send events: the live host (or debug on), not an excluded path. */
export function isTrackingHost(): boolean {
  if (typeof window === "undefined") return false;
  if (isExcludedPath(window.location.pathname)) return false;
  return window.location.hostname === PRODUCTION_HOST || isDebug();
}

/** Loads whichever vendor scripts have an ID configured. Idempotent. */
export function initTracking(): void {
  if (!isTrackingHost()) return;
  if (META_PIXEL_ID) loadMetaPixel(META_PIXEL_ID);
  if (GA_MEASUREMENT_ID) {
    loadGa4(GA_MEASUREMENT_ID, isDebug(), {
      page_location: trimmedLocation(),
      page_referrer: currentReferrer(),
    });
    // emit() runs this before every event. On a fresh document a child's
    // effect (view_item, purchase) fires before TrackingRoot's first
    // trackPageView, so without this the first GA4 event would carry gtag's
    // default, untrimmed location.href.
    // Same for the referrer: gtag would otherwise send the raw
    // document.referrer, which can carry another page's query string.
    try {
      window.gtag?.("set", {
        page_location: trimmedLocation(),
        page_referrer: currentReferrer(),
      });
    } catch {
      // ignore
    }
  }
}

type MetaCall = { event: string; params?: object; options?: object };
type GaCall = { event: string; params?: object };

/**
 * Sends one logical event to each configured platform. Loads the scripts
 * first if they aren't yet — a child component's effect (ViewContent on the
 * product page) runs before TrackingRoot's mount effect does.
 */
function emit({ meta, ga }: { meta?: MetaCall; ga?: GaCall }): void {
  if (!isTrackingHost()) return;
  if (!META_PIXEL_ID && !GA_MEASUREMENT_ID) return;
  initTracking();

  try {
    if (meta && META_PIXEL_ID && window.fbq) {
      if (meta.options) {
        window.fbq("track", meta.event, meta.params ?? {}, meta.options);
      } else if (meta.params) {
        window.fbq("track", meta.event, meta.params);
      } else {
        window.fbq("track", meta.event);
      }
    }
  } catch {
    // A tracker must never break the page.
  }

  try {
    if (ga && GA_MEASUREMENT_ID && window.gtag) {
      window.gtag("event", ga.event, ga.params ?? {});
    }
  } catch {
    // As above.
  }
}

/**
 * origin + pathname + allowlisted params (utm_* and the few above). Hash
 * dropped. Anything that doesn't parse as an http(s) URL becomes "".
 */
function trimUrl(href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return "";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "";
  const kept = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (key.startsWith("utm_") || ALLOWED_PARAMS.has(key)) {
      kept.append(key, value);
    }
  }
  const query = kept.toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
}

function trimmedLocation(): string {
  return trimUrl(window.location.href);
}

/** The last URL a page view was sent for, trimmed; null before the first. */
let previousLocation: string | null = null;
/** page_referrer of the current page view; null before the first. */
let pageReferrer: string | null = null;

/**
 * The browser's referrer, trimmed by the same rules as page_location. Never
 * send the raw document.referrer: it can be a token-bearing URL such as
 * /reset-password?token=… (those pages also set a `referrer` policy).
 */
function trimmedDocumentReferrer(): string {
  return document.referrer ? trimUrl(document.referrer) : "";
}

/** page_referrer for GA4 events on the current page. */
function currentReferrer(): string {
  return pageReferrer ?? trimmedDocumentReferrer();
}

/** An address change that is not a page view; see skipPageView. */
let skippedHref: string | null = null;

/**
 * Tells TrackingRoot that the next change, to this same-site address, is not a
 * page view. The collection's search saves half-typed text to the address so
 * that refresh and Back keep it; only a submitted search is counted.
 */
export function skipPageView(href: string): void {
  skippedHref = href;
}

/** Whether this address was skipped. Forgets it either way. */
export function takeSkippedPageView(href: string): boolean {
  const isSkipped = skippedHref === href;
  skippedHref = null;
  return isSkipped;
}

/**
 * One Meta PageView and one GA4 page_view for the current URL. Called by
 * TrackingRoot on first render and on every client-side navigation, and by the
 * collection when a search is submitted that the address already holds.
 */
export function trackPageView(): void {
  if (!isTrackingHost()) return;

  const location = trimmedLocation();
  // After a client-side navigation the referrer is the previous tracked URL.
  const referrer = previousLocation ?? trimmedDocumentReferrer();
  previousLocation = location;
  pageReferrer = referrer;

  // Later events on this page (view_item, add_to_cart…) report the trimmed
  // URL too, rather than gtag's default of the full location.href.
  if (GA_MEASUREMENT_ID) {
    initTracking();
    try {
      window.gtag?.("set", {
        page_location: location,
        page_referrer: referrer,
      });
    } catch {
      // ignore
    }
  }

  emit({ meta: { event: "PageView" } });

  // Deferred a tick so the new route's <title> is in place.
  window.setTimeout(() => {
    emit({
      ga: {
        event: "page_view",
        params: {
          page_location: location,
          page_title: document.title,
          page_referrer: referrer,
        },
      },
    });
  }, 0);
}

export interface TrackedProduct {
  /** Product `_id` — the content_id on every platform. */
  id: string;
  name: string;
  /** Unit price in whole taka. */
  price: number;
}

export function trackViewContent(product: TrackedProduct): void {
  emit({
    meta: {
      event: "ViewContent",
      params: {
        content_ids: [product.id],
        content_type: "product",
        content_name: product.name,
        value: product.price,
        currency: CURRENCY,
      },
    },
    ga: {
      event: "view_item",
      params: {
        currency: CURRENCY,
        value: product.price,
        items: [
          {
            item_id: product.id,
            item_name: product.name,
            price: product.price,
          },
        ],
      },
    },
  });
}

/** One unit of one colourway added to the cart. */
export function trackAddToCart(
  product: TrackedProduct & { color: string },
): void {
  emit({
    meta: {
      event: "AddToCart",
      params: {
        content_ids: [product.id],
        content_type: "product",
        contents: [{ id: product.id, quantity: 1, item_price: product.price }],
        value: product.price,
        currency: CURRENCY,
      },
    },
    ga: {
      event: "add_to_cart",
      params: {
        currency: CURRENCY,
        value: product.price,
        items: [
          {
            item_id: product.id,
            item_name: product.name,
            item_variant: product.color,
            price: product.price,
            quantity: 1,
          },
        ],
      },
    },
  });
}

/** A cart or order line as the tracker needs it. */
export interface TrackedLine {
  productId: string;
  name: string;
  color: string;
  /** Unit price in whole taka. */
  price: number;
  qty: number;
}

function lineParams(lines: TrackedLine[]) {
  return {
    content_ids: [...new Set(lines.map((line) => line.productId))],
    contents: lines.map((line) => ({
      id: line.productId,
      quantity: line.qty,
      item_price: line.price,
    })),
    num_items: lines.reduce((sum, line) => sum + line.qty, 0),
    items: lines.map((line) => ({
      item_id: line.productId,
      item_name: line.name,
      item_variant: line.color,
      price: line.price,
      quantity: line.qty,
    })),
  };
}

export function trackInitiateCheckout(lines: TrackedLine[]): void {
  if (lines.length === 0) return;
  const { content_ids, contents, num_items, items } = lineParams(lines);
  const value = lines.reduce((sum, line) => sum + line.price * line.qty, 0);

  emit({
    meta: {
      event: "InitiateCheckout",
      params: {
        content_ids,
        content_type: "product",
        contents,
        num_items,
        value,
        currency: CURRENCY,
      },
    },
    ga: {
      event: "begin_checkout",
      params: { currency: CURRENCY, value, items },
    },
  });
}

export interface TrackedPurchase {
  orderNumber: string;
  /** Before the discount. */
  subtotal: number;
  /** `code` only when a coupon was used, in its exact capitals. */
  discount?: { amount: number; code?: string };
  deliveryFee: number;
  items: TrackedLine[];
}

/**
 * GA4 has no order-level discount amount: its docs ask for the discount to be
 * spread over the items, each `price` being the unit price after its share.
 * Split by price, so every unit loses the same percent. Two decimals, so on
 * some orders the items sum to a few paisa off `value`, which stays exact.
 * Meta documents no such rule, so its `item_price` stays the listed price.
 */
function discountedItems(
  items: ReturnType<typeof lineParams>["items"],
  order: TrackedPurchase,
) {
  const amount = order.discount?.amount ?? 0;
  if (amount <= 0 || order.subtotal <= 0) return items;
  return items.map((item) => {
    const off = Math.round((item.price * amount * 100) / order.subtotal) / 100;
    return {
      ...item,
      price: Math.round((item.price - off) * 100) / 100,
      discount: off,
    };
  });
}

/**
 * The placed order. Deduplicated with the server-side Conversions API event
 * by name + ID (see purchaseEventId in constants.ts); the caller
 * (TrackPurchase) is responsible for sending it once per order per browser.
 */
export function trackPurchase(order: TrackedPurchase): void {
  if (order.items.length === 0) return;
  const { content_ids, contents, num_items, items } = lineParams(order.items);
  const value = purchaseValue(order);
  const eventId = purchaseEventId(order.orderNumber);

  emit({
    meta: {
      event: PURCHASE_EVENT_NAME,
      params: {
        content_ids,
        content_type: "product",
        contents,
        num_items,
        value,
        currency: CURRENCY,
        order_id: order.orderNumber,
      },
      options: { eventID: eventId },
    },
    ga: {
      event: "purchase",
      params: {
        transaction_id: eventId,
        value,
        shipping: order.deliveryFee,
        currency: CURRENCY,
        ...(order.discount?.code ? { coupon: order.discount.code } : {}),
        items: discountedItems(items, order),
      },
    },
  });
}

/** A click on the shop's phone number or Instagram link. Never the number itself. */
export function trackContact(method: "phone" | "instagram"): void {
  if (!isTrackingHost()) return;
  emit({
    meta: { event: "Contact", params: { content_name: method } },
    ga: {
      event: "contact_click",
      params: { method, link_location: window.location.pathname },
    },
  });
}
