// The pre-order terms, in one place: what it takes off and how long it takes.
// Pure and free of server imports. The product page quotes from here and
// placeOrder charges and dates from here, so the two cannot disagree.

import { discountAmount } from "@/features/checkout/lib/discount";
import { dhakaDateStamp } from "@/lib/datetime";

export const PREORDER_DISCOUNT_PERCENT = 10;
/** Delivered within this many calendar months of the order date. */
const PREORDER_DELIVERY_MONTHS = 1;

/** An open pre-order due within this many days is flagged in the admin. */
const DUE_SOON_DAYS = 7;

const MS_PER_DAY = 86_400_000;

/**
 * Whether this colourway is sold as a pre-order right now: nothing on the
 * shelf, and the product's switch is not off.
 */
export function canPreorder(
  product: { preordersEnabled: boolean },
  variant: { stock: number },
): boolean {
  return product.preordersEnabled && variant.stock <= 0;
}

/** What one piece costs as a pre-order, in whole taka. */
export function preorderPrice(price: number): number {
  return price - discountAmount(price, PREORDER_DISCOUNT_PERCENT);
}

/** The Dhaka calendar day of a moment, as a day number that can be compared. */
function dhakaDay(value: Date): number {
  const stamp = dhakaDateStamp(value);
  return (
    Date.UTC(
      2000 + Number(stamp.slice(0, 2)),
      Number(stamp.slice(2, 4)) - 1,
      Number(stamp.slice(4, 6)),
    ) / MS_PER_DAY
  );
}

/**
 * The day a pre-order placed at `from` is promised by: the same date next
 * month on the shop's calendar, or that month's last day when it is shorter
 * (31 January gives 28 February). Held at 12:00 UTC, which is the same
 * calendar day in Dhaka.
 */
export function promisedDeliveryDate(from: Date): Date {
  const day = new Date(dhakaDay(from) * MS_PER_DAY);
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth() + PREORDER_DELIVERY_MONTHS;
  const lastOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(year, month, Math.min(day.getUTCDate(), lastOfMonth), 12),
  );
}

/** How close a promised date is. Late starts the day after it. */
export type PreorderDue = "later" | "soon" | "late";

export function preorderDue(promisedAt: Date, now: Date): PreorderDue {
  const daysLeft = dhakaDay(promisedAt) - dhakaDay(now);
  if (daysLeft < 0) return "late";
  return daysLeft <= DUE_SOON_DAYS ? "soon" : "later";
}
