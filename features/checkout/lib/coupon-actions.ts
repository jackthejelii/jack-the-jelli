"use server";

import { COUPON_REFUSAL_MESSAGES } from "@/features/checkout/lib/coupon-code";
import { findUsableCoupon } from "@/features/checkout/lib/coupons";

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
    }
> {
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
