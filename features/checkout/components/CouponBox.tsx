"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  fieldLabelClassName,
  inputClassName,
} from "@/features/checkout/components/checkout-styles";
import type { AppliedDiscount } from "@/features/checkout/lib/discount";
import type { CouponControls } from "@/features/checkout/lib/use-coupon";
import { cn } from "@/lib/utils";

function appliedMessage(
  coupon: { code: string; percent: number },
  discount: AppliedDiscount | null,
): string {
  if (!discount || discount.kind === "coupon") {
    return `Code applied: ${coupon.percent}% off.`;
  }
  const comparison =
    discount.percent === coupon.percent
      ? "takes the same amount off"
      : "takes more off";
  return `Your ${discount.percent}% ${discount.kind === "preorder" ? "pre-order" : "member"} discount ${comparison}, so we used that instead. Your code has not been used up.`;
}

/**
 * The discount code box. It sits inside the checkout <form>, so it is not a
 * form itself: Enter is caught here, or it would place the order.
 */
export default function CouponBox({
  coupon,
  discount,
  pending,
  inputRef,
}: {
  coupon: CouponControls;
  /** The discount the order gets, which may be the member one instead. */
  discount: AppliedDiscount | null;
  /** True while an order is being placed. */
  pending: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const { applied, text, error, checking, paused } = coupon;
  const removeRef = useRef<HTMLButtonElement>(null);

  // Applying and removing swap the control that was just used for another one.
  // Keyboard focus follows the swap, but only when it was made from this box.
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (applied ? removeRef : inputRef).current?.focus({ preventScroll: true });
  }, [applied, inputRef]);

  async function apply() {
    if (checking || pending || paused) return;
    moveFocus.current = true;
    if (!(await coupon.check(text))) {
      moveFocus.current = false;
      inputRef.current?.focus({ preventScroll: true });
    }
  }

  return (
    <div className="mt-6">
      {applied ? (
        <>
          <p className={fieldLabelClassName}>Discount code</p>
          <div className="border-input mt-2 flex min-h-12 items-center justify-between gap-3 border pl-3.5">
            <span className="text-foreground min-w-0 text-[15px] font-semibold break-all">
              {applied.code}
            </span>
            <button
              ref={removeRef}
              type="button"
              disabled={pending}
              onClick={() => {
                moveFocus.current = true;
                coupon.remove();
              }}
              aria-label={`Remove code ${applied.code}`}
              className="text-on-surface-variant hover:text-foreground focus-visible:ring-ring/50 flex h-12 shrink-0 items-center gap-1.5 px-3.5 text-[12px] outline-none focus-visible:ring-3 disabled:opacity-45"
            >
              <X className="size-3.5" aria-hidden="true" />
              Remove
            </button>
          </div>
        </>
      ) : (
        <>
          <label htmlFor="discount-code" className={fieldLabelClassName}>
            Discount code <span className="normal-case">(optional)</span>
          </label>
          <div className="mt-2 flex gap-2">
            {/* No `name`: only an applied code is submitted, through the
                hidden couponCode field. */}
            <Input
              ref={inputRef}
              id="discount-code"
              value={text}
              onChange={(event) => coupon.setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                void apply();
              }}
              readOnly={checking || pending}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-invalid={Boolean(error)}
              aria-describedby="discount-code-message"
              className={cn(inputClassName, "min-w-0 flex-1")}
            />
            <button
              type="button"
              onClick={() => void apply()}
              disabled={checking || pending || paused || !text.trim()}
              className="border-input text-foreground enabled:hover:border-foreground focus-visible:ring-ring/50 flex h-12 w-24 shrink-0 items-center justify-center border text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors outline-none focus-visible:ring-3 disabled:opacity-45"
            >
              {checking ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span className="sr-only">Checking code</span>
                </>
              ) : (
                "Apply"
              )}
            </button>
          </div>
        </>
      )}

      {/* Always in the page: a live region added along with its text is often
          not announced. */}
      <p
        id="discount-code-message"
        role="status"
        aria-live="polite"
        className={cn(
          "text-[13px] leading-relaxed not-empty:mt-2",
          error ? "text-destructive" : "text-on-surface-variant",
        )}
      >
        {error ?? (applied ? appliedMessage(applied, discount) : null)}
      </p>
    </div>
  );
}
