"use client";

import { BadgePercent } from "lucide-react";
import {
  discountAmount,
  type AppliedDiscount,
} from "@/features/checkout/lib/discount";
import { formatPrice } from "@/features/products/lib/format";

/**
 * The member discount at the top of checkout: an offer to guests, a short
 * confirmation to members. An offer only, so guest checkout is named in it and
 * the form carries on directly below.
 */
export default function MemberPanel({
  memberPercent,
  isMember,
  subtotal,
  discount,
  onOpenAccount,
}: {
  /** The current offer. 0 means it is off, and nothing is shown. */
  memberPercent: number;
  isMember: boolean;
  subtotal: number;
  discount: AppliedDiscount | null;
  onOpenAccount: (mode: "signup" | "login") => void;
}) {
  if (memberPercent <= 0) return null;

  const saving = discountAmount(subtotal, memberPercent);
  // Discounts don't add up, so an account gains nothing on this order.
  const codeIsBetter =
    discount?.kind === "coupon" && discount.percent >= memberPercent;

  return (
    <div className="font-plain mb-12">
      {/* Stays mounted for guests and members alike, so the change is read
          out when someone signs in without leaving the page. */}
      <div role="status">
        {isMember && (
          <p className="chrome-panel text-foreground flex items-center gap-3 px-4 py-3 text-[14px] leading-relaxed">
            <BadgePercent className="size-5 shrink-0" aria-hidden="true" />
            {codeIsBetter
              ? `Your code takes more off than the ${memberPercent}% member discount, so we used the code.`
              : `Member discount applied: ${memberPercent}% off`}
          </p>
        )}
      </div>

      {!isMember && (
        <section aria-labelledby="member-offer" className="chrome-panel p-5">
          <h2
            id="member-offer"
            className="font-plain text-foreground text-[20px] leading-tight font-semibold"
          >
            Members get {memberPercent}% off
          </h2>
          <p className="text-on-surface-variant mt-2 text-[14px] leading-relaxed">
            {codeIsBetter
              ? `Your code already takes ${discount.percent}% off this order, and discounts don't add up.`
              : saving > 0
                ? `That's ${formatPrice(saving)} off this order with a free account.`
                : "Accounts are free."}{" "}
            No account needed to order: fill in your details below to check out
            as a guest.
          </p>
          <div className="mt-4 flex flex-col gap-x-6 gap-y-1 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => onOpenAccount("signup")}
              className="chrome-cta focus-visible:ring-ring/50 min-h-12 px-5 text-[14px] font-semibold outline-none focus-visible:ring-3"
            >
              {codeIsBetter
                ? "Create account"
                : `Create account & save ${memberPercent}%`}
            </button>
            <p className="text-on-surface-variant text-center text-[13px]">
              Already a member?{" "}
              <button
                type="button"
                onClick={() => onOpenAccount("login")}
                className="text-foreground focus-visible:ring-ring/50 min-h-11 px-1 underline underline-offset-4 outline-none focus-visible:ring-3"
              >
                Log in
              </button>
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
