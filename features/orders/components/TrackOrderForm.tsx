"use client";

import { useActionState } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import OrderHeader from "@/features/orders/components/OrderHeader";
import OrderReceipt from "@/features/orders/components/OrderReceipt";
import OrderTimeline from "@/features/orders/components/OrderTimeline";
import { lookupOrder } from "@/features/orders/lib/track-actions";
import { emptyTrackState } from "@/features/orders/lib/track-state";

/** Plain-face tracked label, so the form reads plain end to end. */
const labelClassName =
  "font-plain text-[11px] font-semibold tracking-[0.08em] text-white/65 uppercase";

/** Square dark input: hairline box that brightens to white on focus. */
const inputClassName =
  "font-plain h-12 rounded-none border border-white/20 bg-white/[0.03] px-4 text-[16px] shadow-none transition-colors placeholder:text-white/35 hover:border-white/35 focus-visible:border-foreground focus-visible:bg-white/[0.05] focus-visible:ring-0 aria-invalid:border-destructive md:text-[15px]";

/**
 * Guest order tracking: order number plus the phone number the order was
 * placed with. The phone isn't a nicety — it's what stops this being a lookup
 * table for other people's addresses.
 */
export default function TrackOrderForm({
  defaultOrderNumber,
}: {
  /** Prefilled from ?order= on the confirmation email's link. */
  defaultOrderNumber?: string;
}) {
  const [state, formAction, pending] = useActionState(
    lookupOrder,
    emptyTrackState,
  );

  return (
    <div className="w-full">
      <form action={formAction} className="chrome-panel mt-10 p-5 md:p-8">
        <div className="grid gap-5 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field>
            <FieldLabel htmlFor="order" className={labelClassName}>
              Order number
            </FieldLabel>
            <Input
              id="order"
              name="order"
              defaultValue={state.values?.order ?? defaultOrderNumber}
              placeholder="JJ-250805-K3M9"
              autoComplete="off"
              spellCheck={false}
              className={`${inputClassName} tracking-[0.1em] uppercase`}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="phone" className={labelClassName}>
              Phone number
            </FieldLabel>
            <Input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              defaultValue={state.values?.phone}
              placeholder="01XXXXXXXXX"
              className={inputClassName}
            />
          </Field>

          <button
            type="submit"
            disabled={pending}
            className="chrome-cta focus-visible:outline-ring h-12 px-12 text-[11px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 md:w-48"
          >
            {pending && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            Track order
            <ArrowUpRight
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
              strokeWidth={2}
            />
          </button>
        </div>

        {state.message && (
          <p
            role="alert"
            aria-live="polite"
            className="text-destructive mt-5 text-[14px]"
          >
            {state.message}
          </p>
        )}
      </form>

      {state.order && (
        <section className="mt-20 md:mt-28">
          <OrderHeader order={state.order} eyebrow="(02) — Your order" />

          <div className="mt-10 grid items-start gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div>
              <h3 className="chrome-label chrome-rule mb-4 text-white/70">
                Progress
              </h3>
              <OrderTimeline order={state.order} />
            </div>
            <div className="mt-10 lg:mt-0">
              <h3 className="chrome-label chrome-rule mb-4 text-white/70">
                Receipt
              </h3>
              <OrderReceipt order={state.order} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
