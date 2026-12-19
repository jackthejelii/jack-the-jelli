"use server";

import { clientKey, createSharedRateLimiter } from "@/lib/rate-limit";
import { COUPON_REFUSAL_MESSAGES } from "@/features/checkout/lib/coupon-code";
import { findUsableCoupon } from "@/features/checkout/lib/coupons";

/** Slows down guessing codes, with room for a customer retyping theirs. */
const couponLimiter = createSharedRateLimiter({
  binding: "COUPON_RATE_LIMIT",
  max: 10,
});

/**
 * Check a code so the checkout page can preview it. Public, and a preview
 * only: nothing is reserved, and placeOrder looks the coupon up again itself.
 */
export async function applyCoupon(code: string): Promise<
  | { ok: true; code: string; percent: number }
  | {
      ok: false;
      message: string;
      /** The code itself was turned down (not found, expired, used up…). */
      refused?: true;
      /** This address has checked too many codes in the last minute. */
      limited?: true;
    }
> {
  if (await couponLimiter(await clientKey())) {
    return {
      ok: false,
      limited: true,
      message: "Too many attempts. Please wait a minute and try again.",
    };
  }

  try {
    const found = await findUsableCoupon(code);
    if (!found.ok) {
      return {
        ok: false,
        refused: true,
        message: COUPON_REFUSAL_MESSAGES[found.reason],
      };
    }
    return { ok: true, code: found.coupon.code, percent: found.coupon.percent };
  } catch (error) {
    console.error("applyCoupon failed", error);
    return {
      ok: false,
      message: "We couldn't check that code just now. Please try again.",
    };
  }
}
