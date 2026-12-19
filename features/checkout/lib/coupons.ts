import { connectDB } from "@/lib/db";
import { Coupon, Order, type ICoupon } from "@/models";
import {
  COUPON_CODE_PATTERN,
  normalizeCouponCode,
  type CouponRefusalReason,
} from "@/features/checkout/lib/coupon-code";

// Server-only: pulls in Mongoose. Client components use coupon-actions.ts.

export interface UsableCoupon {
  id: string;
  code: string;
  percent: number;
  maxUses: number | null;
}

/**
 * Orders holding a use of this coupon. Cancelled orders give theirs back;
 * returned ones do not. Drafts count, because a Draft is an order being placed
 * right now and leaving it out would let two last uses through together.
 */
export async function countCouponUses(couponId: string): Promise<number> {
  await connectDB();
  return Order.countDocuments({
    "discount.couponId": couponId,
    status: { $ne: "Cancelled" },
  });
}

export type CouponLookup =
  | { ok: true; coupon: UsableCoupon }
  | { ok: false; reason: CouponRefusalReason };

/**
 * The coupon behind `code` if it can be used right now, else why not. A code
 * that doesn't exist and one that is malformed both read as `not_found`.
 */
export async function findUsableCoupon(code: string): Promise<CouponLookup> {
  // Callers pass browser input, so the type is checked as well: an object
  // reaching the filter below would be read as a query operator.
  if (typeof code !== "string") return { ok: false, reason: "not_found" };
  const normalised = normalizeCouponCode(code);
  if (!COUPON_CODE_PATTERN.test(normalised)) {
    return { ok: false, reason: "not_found" };
  }

  await connectDB();
  const coupon = await Coupon.findOne({ code: normalised })
    .select("code percent active expiresAt maxUses")
    .lean<
      | (Pick<
          ICoupon,
          "code" | "percent" | "active" | "expiresAt" | "maxUses"
        > & {
          _id: unknown;
        })
      | null
    >();
  if (!coupon) return { ok: false, reason: "not_found" };
  // Expiry before the switch: an expired code won't come back, and saying
  // "not active right now" would suggest it might.
  if (coupon.expiresAt && coupon.expiresAt.getTime() <= Date.now()) {
    return { ok: false, reason: "expired" };
  }
  if (!coupon.active) return { ok: false, reason: "inactive" };

  const id = String(coupon._id);
  const maxUses = coupon.maxUses ?? null;
  if (maxUses !== null && (await countCouponUses(id)) >= maxUses) {
    return { ok: false, reason: "used_up" };
  }

  return {
    ok: true,
    coupon: { id, code: coupon.code, percent: coupon.percent, maxUses },
  };
}
