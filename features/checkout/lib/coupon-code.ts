import type { DiscountKind } from "@/features/checkout/lib/discount";
import { formatTaka } from "@/features/products/lib/format";

// What a coupon code may look like. Client-safe: the admin form, the checkout
// form and the server all use this one rule.

/** Letters in either case, digits and hyphens, 3-30 characters. */
export const COUPON_CODE_PATTERN = /^[A-Za-z0-9-]{3,30}$/;

/**
 * Trim only. Codes are case-sensitive (`Friend10` and `friend10` are two
 * coupons), so never change the case here, in storage or on screen.
 */
export function normalizeCouponCode(v: string): string {
  return v.trim();
}

/** Why a code can't be used. Codes that don't exist all read as one. */
export type CouponRefusalReason =
  "not_found" | "inactive" | "expired" | "used_up";

/** Never says whether a code exists, so a guess learns nothing from it. */
export const COUPON_INVALID_MESSAGE =
  "That code isn't valid. Codes are case-sensitive, so check the capitals.";

/**
 * What the code box says. A real code that has finished says so, so nobody
 * hunts for a typo in it.
 */
export const COUPON_REFUSAL_MESSAGES: Record<CouponRefusalReason, string> = {
  not_found: COUPON_INVALID_MESSAGE,
  inactive: "This code isn't active right now.",
  expired: "This code has expired.",
  used_up: "This code has been fully used.",
};

/** The same reasons, to follow "Your code" in a sentence. */
const COUPON_REFUSAL_PHRASES: Record<CouponRefusalReason, string> = {
  not_found: "isn't valid",
  inactive: "isn't active right now",
  expired: "has expired",
  used_up: "has been fully used",
};

/**
 * Sent back by placeOrder when the applied code stopped working before the
 * order was placed. Nothing was placed: these are the figures the customer
 * gets without it, to be confirmed with a second press.
 */
export interface CouponRefusal {
  reason: CouponRefusalReason;
  /** The discount that takes over, or 0 when there is none. */
  discountPercent: number;
  total: number;
  /** A pre-order falls back to its own discount, and its button differs. */
  isPreorder?: boolean;
  /** Which discount takes over. Absent when none does. */
  discountKind?: DiscountKind;
}

export function couponRefusalMessage({
  reason,
  discountPercent,
  discountKind,
  total,
  isPreorder,
}: CouponRefusal): string {
  const outcome =
    discountPercent > 0
      ? `so we've applied your ${discountPercent}% ${discountKind === "preorder" ? "pre-order" : "member"} discount instead`
      : "so it has been removed";
  return `Your code ${COUPON_REFUSAL_PHRASES[reason]}, ${outcome}. New total ${formatTaka(total)}. Press ${isPreorder ? "Place pre-order" : "Complete order"} to place it.`;
}
