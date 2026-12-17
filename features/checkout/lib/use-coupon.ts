"use client";

import { useState } from "react";
import { applyCoupon } from "@/features/checkout/lib/coupon-actions";
import { normalizeCouponCode } from "@/features/checkout/lib/coupon-code";

export interface CheckedCoupon {
  code: string;
  percent: number;
}

/**
 * The discount code box's state. A code is either applied (checked by the
 * server, shown with a Remove control) or still text in the box, never both,
 * so "typed but not applied" is always visible to the customer and to the
 * submit handler.
 */
export function useCoupon() {
  const [applied, setApplied] = useState<CheckedCoupon | null>(null);
  const [text, setTextState] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  /** Put a refused code back in the box, with the reason under it. */
  function reject(code: string, message: string) {
    setApplied(null);
    setTextState(code);
    setError(message);
  }

  /** `refusalNote` is added to the reason when a refusal also stops an order. */
  async function check(
    rawCode: string,
    refusalNote = "",
  ): Promise<CheckedCoupon | null> {
    const code = normalizeCouponCode(rawCode);
    if (!code) {
      setError("Enter a code first.");
      return null;
    }

    setChecking(true);
    const result = await applyCoupon(code).catch(() => ({
      ok: false as const,
      message: "We couldn't check that code just now. Please try again.",
    }));
    setChecking(false);

    if (!result.ok) {
      reject(code, `${result.message}${refusalNote}`);
      return null;
    }

    const coupon = { code: result.code, percent: result.percent };
    setApplied(coupon);
    setTextState("");
    setError(null);
    return coupon;
  }

  return {
    applied,
    text,
    error,
    checking,
    check,
    reject,
    setText(next: string) {
      setTextState(next);
      setError(null);
    },
    remove() {
      setApplied(null);
      setTextState("");
      setError(null);
    },
  };
}

export type CouponControls = ReturnType<typeof useCoupon>;
