"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import AppLink from "@/components/layout/AppLink";
import { ArrowUpRight, Truck } from "lucide-react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCartRevalidation } from "@/features/cart/hooks/useCartRevalidation";
import {
  ensureIdempotencyKey,
  useCartHydrated,
  useCartStore,
} from "@/features/cart/lib/cartStore";
import { lineKey, type UnavailableLine } from "@/features/cart/lib/types";
import CheckoutSummary from "@/features/checkout/components/CheckoutSummary";
import DistrictFields from "@/features/checkout/components/DistrictFields";
import {
  fieldHintClassName,
  fieldLabelClassName,
  inputClassName,
  textareaClassName,
} from "@/features/checkout/components/checkout-styles";
import { emptyCheckoutState } from "@/features/checkout/lib/checkout-state";
import { placeOrder } from "@/features/checkout/lib/order-actions";
import type { DeliveryRates } from "@/features/checkout/lib/delivery";
import { readAttribution } from "@/features/tracking/lib/attribution";
import { trackInitiateCheckout } from "@/features/tracking/lib/track";

/** A form group's heading: a 3px rule, then the display face. */
function StepHeading({ title }: { title: string }) {
  return (
    <div className="chrome-rule">
      <h2 className="chrome-display mt-2 text-[clamp(1.9rem,3.6vw,2.75rem)]">
        {title}
      </h2>
    </div>
  );
}

export interface CheckoutDefaults {
  fullName?: string;
  email?: string;
  phone?: string;
}

/**
 * The whole checkout screen: one <form> spanning both columns, so the
 * "Complete Order" button in the summary submits the fields on the left
 * without any `form=` plumbing.
 *
 * The cart is client-only, so it reaches the Server Action as a JSON hidden
 * input of `(productId, qty)` pairs — the same shape the images field uses in
 * the admin product form. Nothing else about the cart is sent, and nothing
 * sent about it is trusted.
 */
export default function CheckoutView({
  defaults,
  rates,
}: {
  defaults: CheckoutDefaults;
  /**
   * The shop's live delivery rates, read on the server and handed down. This
   * column only ever *quotes* them — `placeOrder` reads them again and
   * reprices the order from scratch, so a stale tab shows an old figure and
   * still gets charged the current one.
   */
  rates: DeliveryRates;
}) {
  const [state, formAction, pending] = useActionState(
    placeOrder,
    emptyCheckoutState,
  );

  const hydrated = useCartHydrated();
  const items = useCartStore((state) => state.items);
  const withdrawn = useCartStore((state) => state.withdrawn);
  const idempotencyKey = useCartStore((state) => state.idempotencyKey);
  const [district, setDistrict] = useState(state.values?.district ?? "");

  // Campaign tags saved from the visitor's arrival link, sent with the order
  // for the admin "Source" panel. Read after mount because they live in
  // localStorage — reading during render would differ between server and
  // client. Empty means a direct visit; the schema treats it as nothing.
  const [attribution, setAttribution] = useState("");
  useEffect(() => {
    const saved = readAttribution();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read from localStorage after mount, by design
    if (saved) setAttribution(JSON.stringify(saved));
  }, []);

  // The hidden input carries the key, but the store starts with none and only
  // mints one in the browser (see newIdempotencyKey). Should that not have
  // happened by the time Place Order is pressed, mint it here rather than let
  // the schema refuse the order as "Could not identify this order".
  const submit = (formData: FormData) => {
    if (!formData.get("idempotencyKey")) {
      formData.set("idempotencyKey", ensureIdempotencyKey());
    }
    return formAction(formData);
  };

  // Re-price and re-check stock once the persisted cart is available, so a
  // week-old cart doesn't quote last month's numbers on the final screen.
  useCartRevalidation(hydrated);

  const lines = hydrated ? items : [];

  // A line revalidateCart clamped to zero is kept in the cart so it can be
  // shown as sold out, but it must never be submitted: the schema requires
  // qty >= 1, and a rejected `items` array has no field on screen to hang its
  // error on — the customer would get "correct the highlighted fields" with
  // nothing highlighted and no way forward.
  const sellable = lines.filter((line) => line.qty > 0);
  const soldOut: UnavailableLine[] = lines
    .filter((line) => line.qty <= 0)
    .map((line) => ({
      productId: line.productId,
      variantId: line.variantId,
      name: line.name,
      color: line.color,
      available: 0,
      requested: 1,
      reason: "sold-out" as const,
    }));

  // The server's verdict from the last attempt, minus any line the customer has
  // since put right — removed outright, or reduced to within what was actually
  // left. Quantity and not just membership, or the alert keeps offering
  // "Reduce to 2" for a line already sitting at 2, and keeps saying "you asked
  // for 5" after they've complied. A line no longer in the cart has no quantity
  // to compare, which is what drops it.
  // Keyed by the (product, colour) pair: matching on the product alone would
  // let a corrected black wallet clear the alert still owed for the tan one.
  const currentQty = new Map(lines.map((line) => [lineKey(line), line.qty]));
  const reported = (state.unavailable ?? []).filter((line) => {
    const qty = currentQty.get(lineKey(line));
    return qty !== undefined && qty > line.available;
  });

  const blockers = soldOut.length > 0 ? soldOut : reported;

  // InitiateCheckout once per visit to this screen, as soon as the persisted
  // cart is readable and holds something that can be ordered.
  const checkoutTracked = useRef(false);
  const hasSellable = hydrated && sellable.length > 0;
  useEffect(() => {
    if (!hasSellable || checkoutTracked.current) return;
    checkoutTracked.current = true;
    trackInitiateCheckout(
      sellable.map((line) => ({
        productId: line.productId,
        name: line.name,
        color: line.color,
        price: line.price,
        qty: line.qty,
      })),
    );
    // Fires on the first moment there is a cart, not on every cart change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSellable]);

  if (hydrated && lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-360 flex-col items-center px-5 pt-40 pb-40 text-center md:px-16">
        <h1 className="chrome-display text-[clamp(2.8rem,8vw,6.5rem)]">
          Nothing to
          <br />
          <span className="chrome-outline-text">check out</span>
        </h1>
        <p className="font-plain text-on-surface-variant mt-6 max-w-md text-[15px] leading-relaxed">
          {withdrawn.length > 0
            ? "The last of your pieces sold out or was withdrawn before you could order it. Nothing was placed."
            : "Your cart is empty. Every piece is made in small numbers, and the collection is worth a look."}
        </p>
        <AppLink
          href="/collection"
          className="chrome-cta chrome-label mt-10 h-14 w-60"
        >
          Browse the collection
          <ArrowUpRight
            className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
            strokeWidth={2}
            aria-hidden="true"
          />
        </AppLink>
      </div>
    );
  }

  return (
    <form
      action={submit}
      className="mx-auto max-w-360 px-5 pt-32 pb-32 md:px-16 md:pt-40"
    >
      {/* The cart, reduced to the only three things the server reads. */}
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          sellable.map((line) => ({
            productId: line.productId,
            variantId: line.variantId,
            qty: line.qty,
          })),
        )}
      />
      {/* Rotated by the store on every cart mutation, held steady across
          network retries — this is what makes a double-click one order. */}
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="attribution" value={attribution} />

      <header className="mb-12 md:mb-16">
        <h1 className="chrome-display text-[clamp(3rem,9vw,8rem)]">
          Check<span className="chrome-irid-text">out</span>
        </h1>
        <p className="font-plain text-on-surface-variant mt-5 max-w-md text-[15px] leading-relaxed">
          Please provide your details below to complete your order.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          {withdrawn.length > 0 && (
            <p
              role="status"
              className="font-plain border-border bg-card text-on-surface-variant mb-10 border px-4 py-3 text-[14px]"
            >
              {withdrawn.length === 1
                ? `${withdrawn[0]} is no longer available and has been removed from your order.`
                : `${withdrawn.length} pieces are no longer available and have been removed from your order.`}
            </p>
          )}

          {state.message && !state.unavailable && (
            <p
              role="alert"
              aria-live="polite"
              className="font-plain border-destructive/50 bg-destructive/10 text-destructive mb-10 border px-4 py-3 text-[14px]"
            >
              {/* `items` and `idempotencyKey` are hidden inputs, so their zod
                  errors have no field on screen to render under. Promoting
                  them here stops "correct the highlighted fields" from
                  pointing at nothing highlighted. */}
              {state.errors?.items ??
                state.errors?.idempotencyKey ??
                state.message}
            </p>
          )}

          <section>
            <StepHeading title="Contact information" />
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Field
                data-invalid={Boolean(state.errors?.fullName) || undefined}
              >
                <FieldLabel htmlFor="fullName" className={fieldLabelClassName}>
                  Full Name
                </FieldLabel>
                <Input
                  id="fullName"
                  name="fullName"
                  autoComplete="name"
                  defaultValue={state.values?.fullName ?? defaults.fullName}
                  aria-invalid={Boolean(state.errors?.fullName)}
                  placeholder="e.g. Rafiq Ahmed"
                  className={inputClassName}
                />
                <FieldError>{state.errors?.fullName}</FieldError>
              </Field>

              <Field data-invalid={Boolean(state.errors?.phone) || undefined}>
                <FieldLabel htmlFor="phone" className={fieldLabelClassName}>
                  Phone Number
                </FieldLabel>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  defaultValue={state.values?.phone ?? defaults.phone}
                  aria-invalid={Boolean(state.errors?.phone)}
                  placeholder="01XXXXXXXXX"
                  className={inputClassName}
                />
                <FieldError>{state.errors?.phone}</FieldError>
                <p className={fieldHintClassName}>
                  We call this number to confirm every order before it ships.
                </p>
              </Field>

              <Field
                className="sm:col-span-2"
                data-invalid={Boolean(state.errors?.email) || undefined}
              >
                <FieldLabel htmlFor="email" className={fieldLabelClassName}>
                  Email <span className="normal-case">(optional)</span>
                </FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  defaultValue={state.values?.email ?? defaults.email}
                  aria-invalid={Boolean(state.errors?.email)}
                  placeholder="you@example.com"
                  className={inputClassName}
                />
                <FieldError>{state.errors?.email}</FieldError>
                <p className={fieldHintClassName}>
                  For a written receipt. Leave it blank if you&apos;d rather
                  not.
                </p>
              </Field>
            </div>
          </section>

          <section className="mt-16">
            <StepHeading title="Shipping destination" />
            <div className="mt-8 flex flex-col gap-6">
              <Field data-invalid={Boolean(state.errors?.street) || undefined}>
                <FieldLabel htmlFor="street" className={fieldLabelClassName}>
                  Street Address / Apartment
                </FieldLabel>
                <Input
                  id="street"
                  name="street"
                  autoComplete="street-address"
                  defaultValue={state.values?.street}
                  aria-invalid={Boolean(state.errors?.street)}
                  placeholder="House / Flat No., Road Name, Area"
                  className={inputClassName}
                />
                <FieldError>{state.errors?.street}</FieldError>
              </Field>

              <DistrictFields
                errors={state.errors}
                values={state.values}
                district={district}
                onDistrictChange={setDistrict}
              />

              <Field data-invalid={Boolean(state.errors?.notes) || undefined}>
                <FieldLabel htmlFor="notes" className={fieldLabelClassName}>
                  Delivery Notes <span className="normal-case">(optional)</span>
                </FieldLabel>
                <Textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  defaultValue={state.values?.notes}
                  aria-invalid={Boolean(state.errors?.notes)}
                  placeholder="Landmark, preferred delivery time, anything else the courier should know."
                  className={textareaClassName}
                />
                <FieldError>{state.errors?.notes}</FieldError>
              </Field>
            </div>
          </section>

          <section className="mt-16">
            <StepHeading title="Payment method" />
            {/* One method, so this is a statement rather than a choice. An
                online-payment tile would be a promise the storefront can't
                keep — there is no gateway. */}
            <div className="chrome-panel font-plain mt-8 flex items-center gap-4 p-5">
              <span className="border-border flex size-11 shrink-0 items-center justify-center border">
                <Truck className="text-foreground size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-foreground text-[16px] font-semibold">
                  Cash on Delivery (COD)
                </p>
                <p className="text-on-surface-variant mt-0.5 text-[13px]">
                  Pay the courier in cash when your piece arrives.
                </p>
              </div>
              <span className="chrome-label bg-foreground text-background hidden shrink-0 px-2 py-1 sm:inline">
                Only option
              </span>
            </div>
          </section>
        </div>

        <div className="lg:col-span-5">
          <CheckoutSummary
            items={lines}
            district={district}
            pending={pending}
            unavailable={blockers}
            blocked={soldOut.length > 0}
            notice={state.unavailable ? state.message : undefined}
            rates={rates}
          />
        </div>
      </div>
    </form>
  );
}
