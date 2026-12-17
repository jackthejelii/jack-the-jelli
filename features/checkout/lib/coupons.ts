import { connectDB } from "@/lib/db";
import { Coupon, Order, type ICoupon } from "@/models";
import {
  COUPON_CODE_PATTERN,
  normalizeCouponCode,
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

/**
 * The coupon behind `code` if it can be used right now, else null. The reason
 * is not reported: customers get one message for every unusable code.
 */
export async function findUsableCoupon(
  code: string,
): Promise<UsableCoupon | null> {
  // Callers pass browser input, so the type is checked as well: an object
  // reaching the filter below would be read as a query operator.
  if (typeof code !== "string") return null;
  const normalised = normalizeCouponCode(code);
  if (!COUPON_CODE_PATTERN.test(normalised)) return null;

  await connectDB();
  const coupon = await Coupon.findOne({ code: normalised, active: true })
    .select("code percent expiresAt maxUses")
    .lean<
      | (Pick<ICoupon, "code" | "percent" | "expiresAt" | "maxUses"> & {
          _id: unknown;
        })
      | null
    >();
  if (!coupon) return null;
  if (coupon.expiresAt && coupon.expiresAt.getTime() <= Date.now()) return null;

  const id = String(coupon._id);
  const maxUses = coupon.maxUses ?? null;
  if (maxUses !== null && (await countCouponUses(id)) >= maxUses) return null;

  return { id, code: coupon.code, percent: coupon.percent, maxUses };
}
