// Shared tracking contract (marketing/tracking-plan.md §2). Client-safe: no
// imports, so the browser bundle, the checkout schema and the server can all
// read it without pulling anything else in.

/** localStorage key for the last non-direct visit's campaign tags. */
export const ATTRIBUTION_KEY = "jtj_attribution";
/** localStorage key for the order numbers a Purchase was already sent for. */
export const TRACKED_ORDERS_KEY = "jtj_tracked_orders";
/** localStorage flag ("1") that turns tracking on off the production host. */
export const DEBUG_KEY = "jtj_tracking_debug";

export const PRODUCTION_HOST = "jackthejelli.com";
export const CURRENCY = "BDT";

/** Longest value kept for any attribution field. */
export const ATTRIBUTION_MAX_LENGTH = 200;

/**
 * Where an order came from, as the visitor's arrival link said. Every value is
 * a string of at most ATTRIBUTION_MAX_LENGTH characters; `capturedAt` is ISO.
 * `referrer` is a host only, never a full URL.
 */
export type Attribution = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  fbclid?: string;
  gclid?: string;
  landingPage?: string;
  referrer?: string;
  capturedAt?: string;
};

// ---------------------------------------------------------------------------
// Purchase contract shared by the browser Pixel (features/tracking/lib/track.ts)
// and the server-side Conversions API (tracking-plan.md §5). Meta deduplicates
// a browser and a server event only when BOTH the event name and the event ID
// match, so both sides must build them from these helpers — never by hand.

/** Meta event name for a placed order, browser and server alike. */
export const PURCHASE_EVENT_NAME = "Purchase";

/**
 * The deduplication key for a placed order: the order number itself, verbatim
 * (Pixel `eventID` = CAPI `event_id` = GA4 `transaction_id`). A function so the
 * two sides can never drift apart if the scheme ever changes.
 */
export function purchaseEventId(orderNumber: string): string {
  return orderNumber;
}

/**
 * The conversion value reported for an order: goods only. The delivery fee is
 * passed straight to the courier, so ROAS is measured on the subtotal (GA4
 * still receives the fee separately as `shipping`). Switch both platforms to
 * `totalAmount` by changing this one line.
 */
export function purchaseValue(order: {
  subtotal: number;
  totalAmount?: number;
}): number {
  return order.subtotal;
}
