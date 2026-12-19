import { z } from "zod";

import {
  COUPON_CODE_PATTERN,
  normalizeCouponCode,
} from "@/features/checkout/lib/coupon-code";
import {
  MAX_DISCOUNT_PERCENT,
  MIN_DISCOUNT_PERCENT,
} from "@/features/checkout/lib/discount";
import { REPORTING_TIMEZONE } from "@/features/admin/lib/date-range";
import { OBJECT_ID_PATTERN } from "@/features/admin/lib/product-schema";

// Client-safe: the coupon dialog and the Server Actions share this file.

// ── Expiry ──────────────────────────────────────────────────────────────
//
// The admin picks the last day a code works. What is stored is the instant it
// stops: midnight in Dhaka at the end of that day (see models/Coupon.ts).

/** Bangladesh is UTC+6 all year, with no daylight saving. */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** "2026-12-31" becomes 2026-12-31T18:00:00Z. Null if it isn't a real date. */
export function expiryFromDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (year < 2000) return null;

  // Date.UTC rolls 31 February over into March, so check it came back as typed.
  const typed = new Date(Date.UTC(year, month - 1, day));
  if (typed.toISOString().slice(0, 10) !== value) return null;

  return new Date(Date.UTC(year, month - 1, day + 1) - DHAKA_OFFSET_MS);
}

/** The inverse, for <input type="date">: the last Dhaka day the code works. */
export function expiryToDateInput(expiresAt: Date | string): string {
  const lastInstant = new Date(expiresAt).getTime() - 1;
  return new Date(lastInstant + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** Today's date in Dhaka as "YYYY-MM-DD", for the date input's `min`. */
export function todayInDhaka(now: number = Date.now()): string {
  return new Date(now + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** The same day in words, e.g. "31 Dec 2026". */
export function formatExpiry(expiresAt: Date | string): string {
  return new Date(new Date(expiresAt).getTime() - 1).toLocaleDateString(
    "en-GB",
    {
      timeZone: REPORTING_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
    },
  );
}

// ── Forms ───────────────────────────────────────────────────────────────

export const COUPON_VALUE_FIELDS = [
  "code",
  "percent",
  "expiresOn",
  "maxUses",
] as const;

const couponId = z.string().trim().regex(OBJECT_ID_PATTERN, "Unknown coupon");

// Digits are matched before converting, for the reasons on wholeNumber() in
// settings-schema.ts: coercion would accept "", "7.5" and "1e1".
const DIGITS = /^\d+$/;

export const createCouponSchema = z.object({
  code: z
    .string()
    .transform(normalizeCouponCode)
    .pipe(
      z
        .string()
        .min(1, "Code is required")
        .regex(
          COUPON_CODE_PATTERN,
          "Use 3 to 30 letters, numbers or hyphens, with no spaces",
        ),
    ),
  percent: z
    .string()
    .trim()
    .min(1, "Percent is required")
    .refine((value) => DIGITS.test(value), "Percent must be a whole number")
    .transform(Number)
    .pipe(
      z
        .number()
        .min(
          MIN_DISCOUNT_PERCENT,
          `Percent cannot be below ${MIN_DISCOUNT_PERCENT}`,
        )
        .max(
          MAX_DISCOUNT_PERCENT,
          `Percent cannot be above ${MAX_DISCOUNT_PERCENT}`,
        ),
    ),
  /** Blank means it never expires. */
  expiresOn: z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      const expiresAt = expiryFromDateInput(value);
      if (!expiresAt) {
        ctx.addIssue({ code: "custom", message: "Enter a real date" });
        return z.NEVER;
      }
      return expiresAt;
    }),
  /** Blank means no limit. */
  maxUses: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || DIGITS.test(value),
      "Maximum uses must be a whole number",
    )
    .transform((value) => (value === "" ? null : Number(value)))
    .pipe(
      z
        .number()
        .min(1, "Maximum uses cannot be below 1")
        .max(1_000_000, "Maximum uses cannot be above 1,000,000")
        .nullable(),
    ),
});

export const updateCouponSchema = createCouponSchema.extend({ id: couponId });

export const setCouponActiveSchema = z.object({
  id: couponId,
  active: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export const deleteCouponSchema = z.object({ id: couponId });

/** Missing or non-text fields become "", so the schema does the complaining. */
export function readCouponFormData(formData: FormData) {
  const get = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };

  return {
    id: get("id"),
    code: get("code"),
    percent: get("percent"),
    expiresOn: get("expiresOn"),
    maxUses: get("maxUses"),
  };
}

// ── List ────────────────────────────────────────────────────────────────

export type CouponState = "Active" | "Off" | "Expired" | "Used up";

/**
 * Expired and used up come before off: the switch on the row already shows
 * that it is off, and turning it back on would not make the code work.
 */
export function couponState(
  coupon: {
    active: boolean;
    expiresAt: Date | null;
    uses: number;
    maxUses: number | null;
  },
  now: number,
): CouponState {
  if (coupon.expiresAt && coupon.expiresAt.getTime() <= now) return "Expired";
  if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) {
    return "Used up";
  }
  return coupon.active ? "Active" : "Off";
}

export interface AdminCouponDTO {
  id: string;
  code: string;
  percent: number;
  active: boolean;
  /** ISO instant, or null for never. */
  expiresAt: string | null;
  maxUses: number | null;
  uses: number;
  /** An order shows this code, so it can't be renamed. Includes cancelled ones. */
  codeLocked: boolean;
  state: CouponState;
}
