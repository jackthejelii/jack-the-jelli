import type { Types } from "mongoose";

import { connectDB } from "@/lib/db";
import { Coupon, Order, type ICoupon } from "@/models";
import {
  couponState,
  type AdminCouponDTO,
} from "@/features/admin/lib/coupon-schema";

// Server-only: pulls in Mongoose.

/** Every coupon, newest first, with its uses. */
export async function getAdminCoupons(): Promise<AdminCouponDTO[]> {
  await connectDB();

  const coupons = await Coupon.find()
    .sort({ createdAt: -1, _id: -1 })
    .lean<(ICoupon & { _id: Types.ObjectId })[]>();
  if (coupons.length === 0) return [];

  // One aggregation for the whole list. `uses` must follow the same rule as
  // countCouponUses (features/checkout/lib/coupons.ts): everything except
  // Cancelled. `orders` also counts those, since they still show the code.
  const rows = await Order.aggregate<{
    _id: Types.ObjectId;
    uses: number;
    orders: number;
  }>([
    {
      $match: {
        "discount.couponId": { $in: coupons.map((coupon) => coupon._id) },
      },
    },
    {
      $group: {
        _id: "$discount.couponId",
        uses: { $sum: { $cond: [{ $ne: ["$status", "Cancelled"] }, 1, 0] } },
        orders: { $sum: 1 },
      },
    },
  ]);
  const byCoupon = new Map(rows.map((row) => [String(row._id), row]));

  const now = Date.now();
  return coupons.map((coupon) => {
    const id = String(coupon._id);
    const counted = byCoupon.get(id);
    const uses = counted?.uses ?? 0;
    const expiresAt = coupon.expiresAt ?? null;
    const maxUses = coupon.maxUses ?? null;

    return {
      id,
      code: coupon.code,
      percent: coupon.percent,
      active: coupon.active,
      expiresAt: expiresAt?.toISOString() ?? null,
      maxUses,
      uses,
      codeLocked: (counted?.orders ?? 0) > 0,
      state: couponState(
        { active: coupon.active, expiresAt, uses, maxUses },
        now,
      ),
    };
  });
}
