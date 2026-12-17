import { Schema } from "mongoose";
import { defineModel } from "@/lib/db";
import { COUPON_CODE_PATTERN } from "@/features/checkout/lib/coupon-code";
import {
  MAX_DISCOUNT_PERCENT,
  MIN_DISCOUNT_PERCENT,
} from "@/features/checkout/lib/discount";

/**
 * A discount code the admin hands out.
 *
 * There is deliberately no "times used" counter. Uses are counted from the
 * orders themselves (countCouponUses in features/checkout/lib/coupons.ts), so
 * cancelling or deleting an order gives its use back with no extra write.
 */
export interface ICoupon {
  /** Exactly as typed by the admin. Case-sensitive, never re-cased. */
  code: string;
  /** Whole percent off the product subtotal. */
  percent: number;
  active: boolean;
  /**
   * The exact instant the coupon stops working; null means never.
   *
   * A coupon "valid until 31 December" has to last through the end of that day
   * in Bangladesh (UTC+6, no daylight saving), so store the first instant of
   * the NEXT Dhaka day: 2027-01-01T00:00:00+06:00, i.e. 2026-12-31T18:00:00Z.
   * To show the date again, format one millisecond earlier in Asia/Dhaka.
   */
  expiresAt?: Date | null;
  /** Orders that may use it; null means no limit. */
  maxUses?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const wholeNumber = {
  validator: (value: number | null | undefined) =>
    value == null || Number.isInteger(value),
  message: "{PATH} must be a whole number",
};

const couponSchema = new Schema<ICoupon>(
  {
    // No `lowercase`/`uppercase` and no collation: the default binary
    // comparison is what makes both the index and the lookup case-sensitive.
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: COUPON_CODE_PATTERN,
    },
    percent: {
      type: Number,
      required: true,
      min: MIN_DISCOUNT_PERCENT,
      max: MAX_DISCOUNT_PERCENT,
      validate: wholeNumber,
    },
    active: { type: Boolean, required: true, default: true },
    expiresAt: { type: Date, default: null },
    maxUses: { type: Number, default: null, min: 1, validate: wholeNumber },
  },
  { timestamps: true },
);

// Hot-reload guard: schema edits don't take effect until the dev server
// restarts, since the already-registered model is returned as-is.
const Coupon = defineModel<ICoupon>("Coupon", couponSchema);

export default Coupon;
