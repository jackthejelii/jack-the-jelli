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

/** The same answer for every unusable code, so it never says which exist. */
export const COUPON_INVALID_MESSAGE =
  "That code isn't valid. Codes are case-sensitive, so check the capitals.";
