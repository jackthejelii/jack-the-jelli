"use client";

import { BadgePercent } from "lucide-react";
import { type AppliedDiscount } from "@/features/checkout/lib/discount";

/**
 * The member discount at the top of checkout: an offer to guests, a short
 * confirmation to members. Kept to a heading and two buttons; the guest form
 * carries on directly below, so it needs no explaining.
 */
export default function MemberPanel({
  memberPercent,
  isMember,
  discount,
  preorderPercent = 0,
  onOpenAccount,
}: {
  /** The current offer. 0 means it is off, and nothing is shown. */
  memberPercent: number;
  isMember: boolean;
  discount: AppliedDiscount | null;
  /** What a pre-order takes off by itself, 0 on a normal order. */
  preorderPercent?: number;
  onOpenAccount: (mode: "signup" | "login") => void;
}) {
  if (memberPercent <= 0) return null;
  // The pre-order discount is already as good, so an account saves nothing.
  if (!isMember && memberPercent <= preorderPercent) return null;

  // Discounts don't add up, so an account gains nothing on this order. A tie
  // is not "better": the summary's "Members save…" line only drops out on >.
  const codeIsBetter =
    discount?.kind === "coupon" && discount.percent > memberPercent;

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
              : discount?.kind === "preorder"
                ? `Your ${discount.percent}% pre-order discount is used in place of the ${memberPercent}% member discount.`
                : `Member discount applied: ${memberPercent}% off`}
          </p>
        )}
      </div>

      {!isMember && (
        // A yellow-tinted note, the information colour: an offer, not an
        // alert. Guest checkout needs no words; the form carries on below.
        <section
          aria-labelledby="member-offer"
          className="rounded-[10px] border border-[#f2c94c]/40 bg-[#f2c94c]/[0.07] p-5"
        >
          <h2
            id="member-offer"
            className="font-plain flex items-center gap-2.5 text-[20px] leading-tight font-semibold text-[#f5d77a]"
          >
            <BadgePercent className="size-5 shrink-0" aria-hidden="true" />
            Members get {memberPercent}% off
          </h2>
          <div className="mt-4 flex flex-col gap-x-6 gap-y-1 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => onOpenAccount("signup")}
              className="chrome-cta focus-visible:outline-ring min-h-12 px-5 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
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
