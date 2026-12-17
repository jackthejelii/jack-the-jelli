"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import AppLink from "@/components/layout/AppLink";
import { ArrowUpRight, Truck } from "lucide-react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import AccountDialog from "@/features/auth/components/AccountDialog";
import { revalidateCart } from "@/features/cart/lib/cart-actions";
import { useCartRevalidation } from "@/features/cart/hooks/useCartRevalidation";
import {
  ensureIdempotencyKey,
  useCartHydrated,
  useCartStore,
} from "@/features/cart/lib/cartStore";
import { lineKey, type UnavailableLine } from "@/features/cart/lib/types";
import CheckoutSummary from "@/features/checkout/components/CheckoutSummary";
import DistrictFields from "@/features/checkout/components/DistrictFields";
import MemberPanel from "@/features/checkout/components/MemberPanel";
import {
  fieldHintClassName,
  fieldLabelClassName,
  inputClassName,
  textareaClassName,
} from "@/features/checkout/components/checkout-styles";
import {
  clearCheckoutDraft,
  readTypedValues,
  saveCheckoutDraft,
  takeCheckoutDraft,
  TYPED_FIELDS,
} from "@/features/checkout/lib/checkout-draft";
import {
  emptyCheckoutState,
  type CheckoutFormState,
} from "@/features/checkout/lib/checkout-state";
import { normalizeCouponCode } from "@/features/checkout/lib/coupon-code";
import {
  getDeliveryFee,
  getDeliveryZone,
  isKnownDistrict,
  type DeliveryRates,
} from "@/features/checkout/lib/delivery";
import { pickDiscount } from "@/features/checkout/lib/discount";
import { placeOrder } from "@/features/checkout/lib/order-actions";
import { useCoupon } from "@/features/checkout/lib/use-coupon";
import { useKeepCartOnSignIn } from "@/features/checkout/lib/use-keep-cart-on-sign-in";
import { readAttribution } from "@/features/tracking/lib/attribution";
import { trackInitiateCheckout } from "@/features/tracking/lib/track";

/** Added to the reason when a bad code is what stopped the order. */
const CODE_STOPPED_ORDER =
  " Your order was not placed. Correct the code, or clear the box to order without it.";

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
  memberPercent,
  isMember,
}: {
  defaults: CheckoutDefaults;
  /**
   * The shop's live delivery rates, read on the server and handed down. This
   * column only ever *quotes* them — `placeOrder` reads them again and
   * reprices the order from scratch. A stale tab whose total has since gone up
   * is refused and shown the new one.
   */
  rates: DeliveryRates;
  /** The member discount on offer right now, 0 when it is off. */
  memberPercent: number;
  /** Whether a session exists, which is all it takes to get it. */
  isMember: boolean;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const couponInputRef = useRef<HTMLInputElement>(null);
  const discountNoticeRef = useRef<HTMLParagraphElement>(null);
  const coupon = useCoupon();

  const hydrated = useCartHydrated();
  const items = useCartStore((state) => state.items);
  const withdrawn = useCartStore((state) => state.withdrawn);
  const idempotencyKey = useCartStore((state) => state.idempotencyKey);
  const [district, setDistrict] = useState("");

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

  // Re-price and re-check stock once the persisted cart is available, so a
  // week-old cart doesn't quote last month's numbers on the final screen.
  useCartRevalidation(hydrated);
  useKeepCartOnSignIn();

  const lines = hydrated ? items : [];

  // A line revalidateCart clamped to zero is kept in the cart so it can be
  // shown as sold out, but it must never be submitted: the schema requires
  // qty >= 1, and a rejected `items` array has no field on screen to hang its
  // error on — the customer would get "correct the highlighted fields" with
  // nothing highlighted and no way forward.
  const sellable = lines.filter((line) => line.qty > 0);
  const subtotal = sellable.reduce(
    (total, line) => total + line.price * line.qty,
    0,
  );
  const ownMemberPercent = isMember ? memberPercent : 0;
  const discount = pickDiscount(subtotal, {
    memberPercent: ownMemberPercent,
    coupon: coupon.applied,
  });

  const shownTotal =
    subtotal -
    (discount?.amount ?? 0) +
    (district ? getDeliveryFee(getDeliveryZone(district), subtotal, rates) : 0);

  // A cart just loaded from an account arrives as ids and quantities. Until
  // it is priced the total would read 0, so no order can be placed on it.
  const unpriced = sellable.some((line) => !line.name);
  useCartRevalidation(unpriced);

  const [state, formAction, pending] = useActionState(
    async (
      previous: CheckoutFormState,
      formData: FormData,
    ): Promise<CheckoutFormState> => {
      // The hidden input carries the key, but the store starts with none and
      // only mints one in the browser (see newIdempotencyKey). Should that not
      // have happened by now, mint it here rather than let the schema refuse
      // the order as "Could not identify this order".
      if (!formData.get("idempotencyKey")) {
        formData.set("idempotencyKey", ensureIdempotencyKey());
      }

      // A code typed but never applied is applied now. A good one can only
      // lower the total, so the order goes ahead with it; a bad one stops the
      // order, because the customer is expecting a discount they won't get.
      let current = coupon.applied;
      if (!current && normalizeCouponCode(coupon.text)) {
        current = await coupon.check(coupon.text, CODE_STOPPED_ORDER);
        if (!current) {
          return {
            ok: false,
            values: readTypedValues(formData),
            errors: { couponCode: "refused" },
          };
        }
        const improved = pickDiscount(subtotal, {
          memberPercent: ownMemberPercent,
          coupon: current,
        });
        formData.set("couponCode", improved?.code ?? "");
        formData.set("expectedDiscountPercent", String(improved?.percent ?? 0));
      }

      const next = await placeOrder(previous, formData);
      // A redirect to the success page can resolve with nothing.
      if (!next) return previous;

      if (current && next.errors?.couponCode) {
        coupon.reject(
          current.code,
          `${next.errors.couponCode}${CODE_STOPPED_ORDER}`,
        );
      } else if (current && next.discountChanged) {
        // Its percent may be what changed. Checked before this resolves, so
        // the button can't be pressed again on the old figure.
        await coupon.check(current.code);
      } else if (next.totalChanged) {
        // Reprice the cart for the same reason. The delivery fee comes with
        // the refresh below.
        await revalidateCart(
          sellable.map(({ productId, variantId }) => ({
            productId,
            variantId,
          })),
        ).then(useCartStore.getState().reconcile, () => {});
      }
      return next;
    },
    emptyCheckoutState,
  );

  // After a refusal, bring the reason on screen: on a phone it can be well
  // away from the button. `state` is a new object on every attempt, so this
  // runs per refusal and never for an unrelated render.
  useEffect(() => {
    if (state.errors?.couponCode) {
      couponInputRef.current?.scrollIntoView({ block: "center" });
      couponInputRef.current?.focus({ preventScroll: true });
    } else if (state.discountChanged || state.totalChanged) {
      discountNoticeRef.current?.scrollIntoView({ block: "center" });
      // The member percent, session and delivery rates come from the server.
      startRefresh(() => router.refresh());
    }
  }, [state, router]);

  // Set once a sign-up code has been asked for. From then on the customer may
  // leave for their inbox at any moment, and a phone often reloads the tab on
  // return, so what is typed is saved whenever the page is hidden.
  const [awaitingCode, setAwaitingCode] = useState(false);
  useEffect(() => {
    if (!awaitingCode) return;
    const onHide = () => {
      if (document.visibilityState === "hidden") saveDraft();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  });

  // Back from Google, or reloaded while fetching a code: put back what was typed, once. A field whose value is no
  // longer the one it loaded with has been typed in since, and is left alone.
  useEffect(() => {
    const form = formRef.current;
    const draft = form && takeCheckoutDraft();
    if (draft) {
      for (const name of TYPED_FIELDS) {
        const field = form.elements.namedItem(name);
        const saved = draft[name];
        if (
          saved &&
          (field instanceof HTMLInputElement ||
            field instanceof HTMLTextAreaElement) &&
          field.value === field.defaultValue
        ) {
          field.value = saved;
        }
      }
      const savedDistrict = draft.district;
      if (savedDistrict && isKnownDistrict(savedDistrict)) {
        setDistrict((chosen) => chosen || savedDistrict);
      }
      if (draft.couponCode) {
        // In the box while it is checked, so an order sent meanwhile sees it.
        coupon.setText(draft.couponCode);
        void coupon.check(draft.couponCode);
      }
    }

    // The back button can also return to this very page, still filled in. The
    // draft is then only a stale copy of an address.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clearCheckoutDraft();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const [account, setAccount] = useState<{
    open: boolean;
    mode: "signup" | "login";
    name?: string;
    email?: string;
  }>({ open: false, mode: "signup" });

  function openAccount(mode: "signup" | "login") {
    const typed = formRef.current
      ? readTypedValues(new FormData(formRef.current))
      : {};
    setAccount({
      open: true,
      mode,
      name: typed.fullName?.trim() || undefined,
      email: typed.email?.trim() || undefined,
    });
  }

  function saveDraft() {
    if (!formRef.current) return;
    saveCheckoutDraft({
      ...readTypedValues(new FormData(formRef.current)),
      // The form only carries a code that is in use; keep any other one too.
      couponCode: coupon.applied?.code ?? normalizeCouponCode(coupon.text),
    });
  }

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
  const hasSellable = hydrated && sellable.length > 0 && !unpriced;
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
    <>
      <form
        ref={formRef}
        action={formAction}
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
        {/* Sent only when the code is the discount being used: a member whose own
            discount is as good keeps the code for another day. */}
        <input type="hidden" name="couponCode" value={discount?.code ?? ""} />
        {/* What is on screen, so placeOrder can refuse to charge more. */}
        <input
          type="hidden"
          name="expectedDiscountPercent"
          value={discount?.percent ?? 0}
        />
        <input type="hidden" name="expectedTotal" value={shownTotal} />

        <header className="mb-12 md:mb-16">
          <h1 className="chrome-display text-[clamp(min(11vw,3rem),9vw,8rem)]">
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

            {/* Discount refusals are shown in the summary, where the code box
                and the total are. */}
            {state.message &&
              !state.unavailable &&
              !state.discountChanged &&
              !state.totalChanged &&
              !state.errors?.couponCode && (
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

            <MemberPanel
              memberPercent={memberPercent}
              isMember={isMember}
              subtotal={subtotal}
              discount={discount}
              onOpenAccount={openAccount}
            />

            <section>
              <StepHeading title="Contact information" />
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <Field
                  data-invalid={Boolean(state.errors?.fullName) || undefined}
                >
                  <FieldLabel
                    htmlFor="fullName"
                    className={fieldLabelClassName}
                  >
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
                <Field
                  data-invalid={Boolean(state.errors?.street) || undefined}
                >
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
                    Delivery Notes{" "}
                    <span className="normal-case">(optional)</span>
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
                  <Truck
                    className="text-foreground size-5"
                    aria-hidden="true"
                  />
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
              subtotal={subtotal}
              discount={discount}
              coupon={coupon}
              couponInputRef={couponInputRef}
              memberOfferPercent={isMember ? 0 : memberPercent}
              onOpenAccount={openAccount}
              unpriced={unpriced}
              district={district}
              pending={pending}
              unavailable={blockers}
              blocked={soldOut.length > 0 || refreshing}
              notice={state.unavailable ? state.message : undefined}
              discountNotice={
                state.discountChanged || state.totalChanged
                  ? state.message
                  : undefined
              }
              discountNoticeRef={discountNoticeRef}
              rates={rates}
            />
          </div>
        </div>
      </form>

      {/* Outside the form: it has forms of its own. */}
      <AccountDialog
        open={account.open}
        onOpenChange={(open) => setAccount((now) => ({ ...now, open }))}
        initialMode={account.mode}
        memberPercent={memberPercent}
        defaultName={account.name}
        defaultEmail={account.email}
        googleCallbackURL="/checkout"
        onBeforeRedirect={saveDraft}
        onAwaitingCode={() => {
          saveDraft();
          setAwaitingCode(true);
        }}
        onSuccess={() => {
          setAwaitingCode(false);
          setAccount((now) => ({ ...now, open: false }));
          // The page is still filled in, so the copy isn't needed.
          clearCheckoutDraft();
          // Re-reads the session on the server. The form keeps its state, and
          // CartSessionSync moves the cart to the account on its own.
          startRefresh(() => router.refresh());
        }}
      />
    </>
  );
}
