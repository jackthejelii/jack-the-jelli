"use server";

import { clientKey, createRateLimiter } from "@/lib/rate-limit";
import { COUPON_INVALID_MESSAGE } from "@/features/checkout/lib/coupon-code";
import { findUsableCoupon } from "@/features/checkout/lib/coupons";

/** Slows down guessing codes, with room for a customer retyping theirs. */
const couponLimiter = createRateLimiter({ windowMs: 60_000, max: 10 });

/**
 * Check a code so the checkout page can preview it. Public, and a preview
 * only: nothing is reserved, and placeOrder looks the coupon up again itself.
 */
export async function applyCoupon(
  code: string,
): Promise<
  { ok: true; code: string; percent: number } | { ok: false; message: string }
> {
  if (couponLimiter(await clientKey())) {
    return {
      ok: false,
      message: "Too many attempts. Please wait a minute and try again.",
    };
  }

  try {
    const coupon = await findUsableCoupon(code);
    if (!coupon) return { ok: false, message: COUPON_INVALID_MESSAGE };
    return { ok: true, code: coupon.code, percent: coupon.percent };
  } catch (error) {
    console.error("applyCoupon failed", error);
    return {
      ok: false,
      message: "We couldn't check that code just now. Please try again.",
    };
  }
}
