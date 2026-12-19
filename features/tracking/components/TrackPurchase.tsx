"use client";

import { useEffect } from "react";
import { TRACKED_ORDERS_KEY } from "@/features/tracking/lib/constants";
import { trackPurchase, type TrackedLine } from "@/features/tracking/lib/track";

/** Orders remembered as already reported, newest last. */
const MAX_REMEMBERED = 20;
/** A success page opened later than this after placement is a revisit, not a purchase. */
const WINDOW_MS = 60 * 60 * 1000;

/** Guards a second effect run in the same document if storage is unavailable. */
const sentThisDocument = new Set<string>();

function readTracked(): string[] {
  try {
    const raw = window.localStorage.getItem(TRACKED_ORDERS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is string => typeof entry === "string")
      : [];
  } catch {
    return [];
  }
}

function rememberTracked(list: string[], orderNumber: string): void {
  try {
    window.localStorage.setItem(
      TRACKED_ORDERS_KEY,
      JSON.stringify([...list, orderNumber].slice(-MAX_REMEMBERED)),
    );
  } catch {
    // Storage full or disabled: the in-memory set still covers this page.
  }
}

/**
 * Sends the browser Purchase for a just-placed order, once. The success page
 * can be reloaded, revisited from history, or reached again by the checkout's
 * replay redirect, so it fires only when this browser hasn't reported the
 * order yet AND the order was placed within the last hour. The flag is written
 * before anything is sent. Meta additionally deduplicates against the server
 * event by order number; GA4 has no server copy, so this guard is all it has.
 */
export default function TrackPurchase({
  orderNumber,
  placedAt,
  subtotal,
  discount,
  deliveryFee,
  items,
}: {
  orderNumber: string;
  /** ISO string. */
  placedAt: string;
  subtotal: number;
  discount?: { amount: number; code?: string };
  deliveryFee: number;
  items: TrackedLine[];
}) {
  useEffect(() => {
    if (sentThisDocument.has(orderNumber)) return;

    const placed = Date.parse(placedAt);
    if (Number.isNaN(placed) || Date.now() - placed > WINDOW_MS) return;

    const tracked = readTracked();
    if (tracked.includes(orderNumber)) return;

    sentThisDocument.add(orderNumber);
    rememberTracked(tracked, orderNumber);
    trackPurchase({ orderNumber, subtotal, discount, deliveryFee, items });
    // Keyed on the order alone: the other props describe the same order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNumber]);

  return null;
}
