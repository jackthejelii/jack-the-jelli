"use client";

import { useSyncExternalStore } from "react";
import { promisedDeliveryDate } from "@/features/checkout/lib/preorder";
import { formatOrderDate } from "@/lib/datetime";

const noSubscription = () => () => {};

/**
 * "Delivered by 24 January 2027", for a pre-order placed today.
 *
 * Worked out in the browser: product pages are cached for days, so a date
 * rendered on the server would go stale. Until then, and without JavaScript,
 * it says "within one month". placeOrder sets the date that counts.
 */
export default function PromisedDate() {
  const date = useSyncExternalStore(
    noSubscription,
    () => formatOrderDate(promisedDeliveryDate(new Date())),
    () => null,
  );
  return <>Delivered {date ? `by ${date}` : "within one month"}</>;
}
