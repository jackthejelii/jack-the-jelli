// Discount arithmetic, in one place. Pure and free of server imports: the
// checkout form previews with it, placeOrder charges with it, and
// models/Order.ts enumerates from it, so the three cannot disagree.

export const DISCOUNT_KINDS = ["coupon", "member", "preorder"] as const;

export type DiscountKind = (typeof DISCOUNT_KINDS)[number];

/** The range an admin may set, for coupons and the member discount alike. */
export const MIN_DISCOUNT_PERCENT = 1;
export const MAX_DISCOUNT_PERCENT = 90;

export interface AppliedDiscount {
  kind: DiscountKind;
  percent: number;
  /** Whole taka taken off the product subtotal, never off delivery. */
  amount: number;
  /** Set for coupons only, exactly as the admin typed it. */
  code?: string;
}

/** A percent that isn't a positive number is no discount at all. */
function usablePercent(percent: number): number {
  return Number.isFinite(percent) && percent > 0 ? percent : 0;
}

/** Whole taka off `subtotal`, never negative and never more than it. */
export function discountAmount(subtotal: number, percent: number): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0) return 0;
  // Multiplied before dividing so a half taka stays exact and rounds up.
  const amount = Math.round((subtotal * usablePercent(percent)) / 100);
  return Math.min(amount, subtotal);
}

/**
 * The one discount an order gets: the biggest percent, never a sum. A coupon
 * loses every tie, so a use of it isn't spent on nothing, and a pre-order's own
 * discount wins one. For the same reason a discount that rounds to 0 taka is no
 * discount.
 */
export function pickDiscount(
  subtotal: number,
  input: {
    memberPercent: number;
    coupon?: { code: string; percent: number } | null;
    /** Set for a pre-order only. */
    preorderPercent?: number;
  },
): AppliedDiscount | null {
  const memberPercent = usablePercent(input.memberPercent);
  const couponPercent = usablePercent(input.coupon?.percent ?? 0);

  const preorderPercent = usablePercent(input.preorderPercent ?? 0);

  const percent = Math.max(memberPercent, couponPercent, preorderPercent);
  const amount = discountAmount(subtotal, percent);
  if (amount === 0) return null;

  if (preorderPercent === percent) return { kind: "preorder", percent, amount };
  return input.coupon && couponPercent > memberPercent
    ? { kind: "coupon", percent, amount, code: input.coupon.code }
    : { kind: "member", percent, amount };
}

export function discountLabel(d: {
  kind: DiscountKind;
  percent: number;
  code?: string;
}): string {
  if (d.kind === "member") return `Member discount (${d.percent}%)`;
  if (d.kind === "preorder") return `Pre-order discount (${d.percent}%)`;
  return d.code
    ? `Discount ${d.code} (${d.percent}%)`
    : `Discount (${d.percent}%)`;
}
