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
import { useGoogleRefusal } from "@/features/auth/lib/use-google-refusal";
import { revalidateCart } from "@/features/cart/lib/cart-actions";
import { useCartRevalidation } from "@/features/cart/hooks/useCartRevalidation";
import {
  ensureIdempotencyKey,
  newIdempotencyKey,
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
  readCheckoutDraft,
  readTypedValues,
  saveCheckoutDraft,
  TYPED_FIELDS,
  type CheckoutDraft,
} from "@/features/checkout/lib/checkout-draft";
import { emptyCheckoutState } from "@/features/checkout/lib/checkout-state";
import { normalizeCouponCode } from "@/features/checkout/lib/coupon-code";
import {
  getDeliveryFee,
  getDeliveryZone,
  isKnownDistrict,
  type DeliveryRates,
} from "@/features/checkout/lib/delivery";
import { pickDiscount } from "@/features/checkout/lib/discount";
import { placeOrder } from "@/features/checkout/lib/order-actions";
import { PREORDER_DISCOUNT_PERCENT } from "@/features/checkout/lib/preorder";
import type { PreorderPiece } from "@/features/checkout/lib/preorder-piece";
import { useCoupon } from "@/features/checkout/lib/use-coupon";
import { useKeepCartOnSignIn } from "@/features/checkout/lib/use-keep-cart-on-sign-in";
import { usePreorderLine } from "@/features/checkout/lib/use-preorder-line";
import { readAttribution } from "@/features/tracking/lib/attribution";
import { trackInitiateCheckout } from "@/features/tracking/lib/track";

/** How long typing pauses before the draft is saved. */
const SAVE_DELAY_MS = 300;

/** placeOrder's answer, which can also carry a refused coupon. */
type PlaceOrderState = Awaited<ReturnType<typeof placeOrder>> & {
  /** Client only: a typed code was applied at the press, so nothing was placed. */
  couponJustApplied?: boolean;
};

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
 *
 * With `preorder` set, that one piece stands in for the cart: it has its own
 * quantity and idempotency key, and the cart store is never read or changed.
 */
export default function CheckoutView({
  defaults,
  rates: pageRates,
  memberPercent: pageMemberPercent,
  isMember,
  preorder,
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
  /** The sold-out colourway being pre-ordered, instead of the cart. */
  preorder?: PreorderPiece;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const couponInputRef = useRef<HTMLInputElement>(null);
  const discountNoticeRef = useRef<HTMLParagraphElement>(null);
  const coupon = useCoupon();
  // From a refused order: newer than the page's own figures, which are cached.
  const [quote, setQuote] = useState<PlaceOrderState["quote"]>();
  const rates = quote?.rates ?? pageRates;
  const memberPercent = quote?.memberPercent ?? pageMemberPercent;

  const cartHydrated = useCartHydrated();
  const items = useCartStore((state) => state.items);
  const cartWithdrawn = useCartStore((state) => state.withdrawn);
  const cartKey = useCartStore((state) => state.idempotencyKey);
  const preorderLine = usePreorderLine(preorder?.variantId);

  const hydrated = Boolean(preorder) || cartHydrated;
  const withdrawn = preorder ? [] : cartWithdrawn;
  const idempotencyKey = preorder ? preorderLine.key : cartKey;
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
  useCartRevalidation(hydrated && !preorder);
  useKeepCartOnSignIn();

  const lines = preorder
    ? [{ ...preorder, qty: preorderLine.qty }]
    : hydrated
      ? items
      : [];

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
    preorderPercent: preorder ? PREORDER_DISCOUNT_PERCENT : 0,
  });

  const shownTotal =
    subtotal -
    (discount?.amount ?? 0) +
    (district ? getDeliveryFee(getDeliveryZone(district), subtotal, rates) : 0);

  // A cart just loaded from an account arrives as ids and quantities. Until
  // it is priced the total would read 0, so no order can be placed on it.
  const unpriced = sellable.some((line) => !line.name);
  useCartRevalidation(unpriced);

  const [state, formAction, pending] = useActionState<
    PlaceOrderState,
    FormData
  >(
    async (
      previous: PlaceOrderState,
      formData: FormData,
    ): Promise<PlaceOrderState> => {
      // The hidden input carries the key, but the store starts with none and
      // only mints one in the browser (see newIdempotencyKey). Should that not
      // have happened by now, mint it here rather than let the schema refuse
      // the order as "Could not identify this order".
      if (!formData.get("idempotencyKey")) {
        formData.set(
          "idempotencyKey",
          preorder ? newIdempotencyKey() : ensureIdempotencyKey(),
        );
      }

      // A code typed but never applied is checked now, the same way Apply
      // checks it, and nothing is placed either way: the customer sees the new
      // total (or the reason under the box) and presses again. An unchecked
      // code never reaches placeOrder.
      const current = coupon.applied;
      if (!current && normalizeCouponCode(coupon.text)) {
        const checked = await coupon.check(coupon.text);
        return {
          ok: false,
          values: readTypedValues(formData),
          ...(checked
            ? { couponJustApplied: true }
            : { errors: { couponCode: "refused" } }),
        };
      }

      const next = await placeOrder(previous, formData);
      // A redirect to the success page can resolve with nothing.
      if (!next) return previous;
      if (next.quote) setQuote(next.quote);
      if (next.keySpent) preorderLine.renewKey();

      if (next.couponRefused) {
        // The code is gone for good, so it leaves the box too. The summary
        // then shows the total the server quoted, and the next press places it.
        coupon.remove();
      } else if (current && next.discountChanged) {
        // Its percent may be what changed. Checked before this resolves, so
        // the button can't be pressed again on the old figure.
        await coupon.check(current.code);
      } else if (next.totalChanged && !preorder) {
        // Reprice the cart for the same reason. A pre-order's price and the
        // delivery fee come with the refresh below.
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
    } else if (state.couponJustApplied) {
      // The box now says what the code took off, beside the new total.
      document
        .getElementById("discount-code-message")
        ?.scrollIntoView({ block: "center" });
    } else if (
      state.couponRefused ||
      state.discountChanged ||
      state.totalChanged
    ) {
      discountNoticeRef.current?.scrollIntoView({ block: "center" });
      // The member percent, session and delivery rates come from the server.
      startRefresh(() => router.refresh());
    } else if (state.preorderRefused || state.keySpent) {
      discountNoticeRef.current?.scrollIntoView({ block: "center" });
    }
  }, [state, router]);

  // What is typed is saved as it is typed, so a reload keeps it. The timer
  // reads the latest render through a ref, never a stale closure.
  const saveNow = useRef(() => {});
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function scheduleSave() {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveNow.current(), SAVE_DELAY_MS);
  }
  useEffect(() => {
    saveNow.current = saveDraft;
  });
  // The code and the district live in state, not in an input that bubbles.
  useEffect(() => {
    scheduleSave();
  }, [district, coupon.applied, coupon.text]);
  useEffect(() => {
    // A phone can reload or drop the tab the moment it is hidden, so don't
    // wait out the delay then.
    const flush = () => {
      if (document.visibilityState === "hidden") saveNow.current();
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", flush);
      clearTimeout(saveTimer.current);
    };
  }, []);

  // On arrival, put back what was typed: after a reload, or back from Google.
  // A field whose value is no longer the one it loaded with has been typed in
  // since, and is left alone. This is the one place to hook into when a draft
  // should be restored for another reason.
  useEffect(() => {
    const form = formRef.current;
    const draft = form && readCheckoutDraft();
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
        // The stored text is only a code to look up again, never a discount.
        coupon.setText(draft.couponCode);
        void coupon.check(draft.couponCode);
      }
    }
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

  // After the draft restore above, so the reopened popup reads the restored email.
  const googleRefusal = useGoogleRefusal(() => openAccount("login"));

  function saveDraft() {
    const form = formRef.current;
    if (!form) return;
    const draft: CheckoutDraft = readTypedValues(new FormData(form));
    // A value still equal to what the account prefilled is not the
    // customer's own, so it stays out: whoever is signed in next gets theirs.
    // Compared with the account, not with the input's default: after a refused
    // order that default is what the customer typed.
    for (const name of ["fullName", "email", "phone"] as const) {
      if (draft[name] === defaults[name]) delete draft[name];
    }
    // The form only carries a code that is in use; keep any other one too.
    draft.couponCode = coupon.applied?.code ?? normalizeCouponCode(coupon.text);
    if (Object.values(draft).some(Boolean)) saveCheckoutDraft(draft);
    else clearCheckoutDraft();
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
        onInput={scheduleSave}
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
        {preorder && <input type="hidden" name="isPreorder" value="1" />}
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
            {preorder ? "Pre-" : "Check"}
            <span className="chrome-irid-text">
              {preorder ? "order" : "out"}
            </span>
          </h1>
          <p className="font-plain text-on-surface-variant mt-5 max-w-md text-[15px] leading-relaxed">
            Please provide your details below to complete your{" "}
            {preorder ? "pre-order" : "order"}.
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
              !state.preorderRefused &&
              !state.keySpent &&
              !state.couponRefused && (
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
              discount={discount}
              preorderPercent={preorder ? PREORDER_DISCOUNT_PERCENT : 0}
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
              blocked={
                soldOut.length > 0 ||
                refreshing ||
                Boolean(state.preorderRefused)
              }
              notice={state.unavailable ? state.message : undefined}
              discountNotice={
                state.couponRefused ||
                state.discountChanged ||
                state.totalChanged ||
                state.preorderRefused ||
                state.keySpent
                  ? state.message
                  : undefined
              }
              discountNoticeRef={discountNoticeRef}
              rates={rates}
              preorder={
                preorder && {
                  piece: preorder,
                  qty: preorderLine.qty,
                  setQty: preorderLine.setQty,
                  available: state.preorderRefused?.available ?? 0,
                }
              }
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
        googleCallbackURL={
          preorder ? `/checkout/pre-order/${preorder.variantId}` : "/checkout"
        }
        loginNotice={googleRefusal}
        onBeforeRedirect={saveDraft}
        onAwaitingCode={saveDraft}
        onSuccess={() => {
          setAccount((now) => ({ ...now, open: false }));
          // Re-reads the session on the server. The form keeps its state, and
          // CartSessionSync moves the cart to the account on its own.
          startRefresh(() => router.refresh());
        }}
      />
    </>
  );
}
