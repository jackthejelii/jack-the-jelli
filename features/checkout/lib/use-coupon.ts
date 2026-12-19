"use client";

import { useEffect, useRef, useState } from "react";
import { applyCoupon } from "@/features/checkout/lib/coupon-actions";
import { normalizeCouponCode } from "@/features/checkout/lib/coupon-code";

export interface CheckedCoupon {
  code: string;
  percent: number;
}

/**
 * Wrong codes in a row before the box pauses. A courtesy for a customer who
 * keeps retyping, not a defence: a reload clears it, and a script calling the
 * server directly never sees it. Hard-to-guess codes are the real protection.
 */
const WRONG_CODES_BEFORE_PAUSE = 5;
const PAUSE_MS = 60_000;
const PAUSED_MESSAGE = "Too many tries. Wait a minute and try again.";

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
  const [paused, setPaused] = useState(false);
  const wrongInARow = useRef(0);
  const pauseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(pauseTimer.current), []);

  /** Stop checking codes for a minute, with the reason under the box. */
  function pause() {
    wrongInARow.current = 0;
    setPaused(true);
    setError(PAUSED_MESSAGE);
    clearTimeout(pauseTimer.current);
    pauseTimer.current = setTimeout(() => {
      setPaused(false);
      setError((current) => (current === PAUSED_MESSAGE ? null : current));
    }, PAUSE_MS);
  }

  /** Put a refused code back in the box, with the reason under it. */
  function reject(code: string, message: string) {
    setApplied(null);
    setTextState(code);
    setError(message);
  }

  async function check(rawCode: string): Promise<CheckedCoupon | null> {
    const code = normalizeCouponCode(rawCode);
    if (!code) {
      setError("Enter a code first.");
      return null;
    }
    if (paused) {
      setTextState(code);
      setError(PAUSED_MESSAGE);
      return null;
    }

    setChecking(true);
    const result = await applyCoupon(code).catch(() => ({
      ok: false as const,
      message: "We couldn't check that code just now. Please try again.",
    }));
    setChecking(false);

    if (!result.ok) {
      reject(code, result.message);
      // Only a code turned down counts towards the pause; a network failure
      // is not the customer's doing. The server saying "too many" pauses now.
      if ("limited" in result && result.limited) {
        pause();
      } else if ("refused" in result && result.refused) {
        wrongInARow.current += 1;
        if (wrongInARow.current >= WRONG_CODES_BEFORE_PAUSE) pause();
      }
      return null;
    }

    wrongInARow.current = 0;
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
    /** True for a minute after too many wrong codes; Apply is off meanwhile. */
    paused,
    check,
    reject,
    setText(next: string) {
      setTextState(next);
      // The pause message stays while the pause lasts, even as they type.
      if (!paused) setError(null);
    },
    remove() {
      setApplied(null);
      setTextState("");
      if (!paused) setError(null);
    },
  };
}

export type CouponControls = ReturnType<typeof useCoupon>;
