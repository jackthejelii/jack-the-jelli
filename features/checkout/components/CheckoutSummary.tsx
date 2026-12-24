"use client";

import type { RefObject } from "react";
import Image from "next/image";
import { ArrowUpRight, Loader2, Minus, Plus, Truck } from "lucide-react";
import { MAX_LINE_QTY } from "@/features/cart/lib/limits";
import { lineKey, type UnavailableLine } from "@/features/cart/lib/types";
import {
  lineLabel,
  useCartHydrated,
  useCartStore,
  type CartItem,
} from "@/features/cart/lib/cartStore";
import BuyInStockButton from "@/features/checkout/components/BuyInStockButton";
import CouponBox from "@/features/checkout/components/CouponBox";
import PromisedDate from "@/features/checkout/components/PromisedDate";
import {
  amountToFreeDelivery,
  getDeliveryFee,
  getDeliveryZone,
  type DeliveryRates,
} from "@/features/checkout/lib/delivery";
import {
  discountAmount,
  discountLabel,
  type AppliedDiscount,
} from "@/features/checkout/lib/discount";
import type { PreorderPiece } from "@/features/checkout/lib/preorder-piece";
import type { CouponControls } from "@/features/checkout/lib/use-coupon";
import { formatPrice } from "@/features/products/lib/format";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The order summary column, and the only place the "Complete Order" button
 * lives — it sits inside the same <form> as the fields (the whole two-column
 * grid is one form), so no `form=` attribute plumbing is needed.
 *
 * Every figure here is a preview. placeOrder recomputes all of it from the
 * database and stores its own numbers; nothing rendered on this screen is
 * submitted as money.
 */
export default function CheckoutSummary({
  items,
  subtotal,
  discount,
  coupon,
  couponInputRef,
  memberOfferPercent,
  onOpenAccount,
  unpriced,
  district,
  pending,
  unavailable,
  blocked,
  notice,
  discountNotice,
  discountNoticeRef,
  rates,
  preorder,
}: {
  items: CartItem[];
  /** Products only, before the discount. */
  subtotal: number;
  /** The one discount this order gets, or null. */
  discount: AppliedDiscount | null;
  coupon: CouponControls;
  couponInputRef: RefObject<HTMLInputElement | null>;
  /** What a guest would get as a member, or 0 when there is nothing to offer. */
  memberOfferPercent: number;
  onOpenAccount: (mode: "signup" | "login") => void;
  /** True while a line has no price yet, so no figure here can be trusted. */
  unpriced: boolean;
  district: string;
  pending: boolean;
  unavailable?: UnavailableLine[];
  /** True while a line can't be ordered — holds the submit button shut. */
  blocked: boolean;
  /** Form-level message from the last attempt, shown with the alert. */
  notice?: string;
  /** Set when the last attempt was refused because the total had gone up. */
  discountNotice?: string;
  discountNoticeRef: RefObject<HTMLParagraphElement | null>;
  /** The shop's live rates, from the server. Quoted here, enforced in placeOrder. */
  rates: DeliveryRates;
  /** Set when this is a pre-order: one piece, with its quantity chosen here. */
  preorder?: {
    piece: PreorderPiece;
    qty: number;
    setQty: (qty: number) => void;
    /** Units back in stock, when that is why the last attempt was refused. */
    available: number;
  };
}) {
  const setQty = useCartStore((state) => state.setQty);
  const removeItem = useCartStore((state) => state.removeItem);

  // revalidateCart clamps a line to the stock that's actually left, which can
  // be zero — the line stays so it can be shown as sold out rather than
  // silently vanishing. It must not be priced, and must not be submitted.
  const sellable = items.filter((line) => line.qty > 0);

  // Until the persisted cart is read back the subtotal is a false ৳0, so the
  // money rows show a placeholder instead of a figure that is about to change.
  // A pre-order doesn't come from the cart, so it has nothing to wait for.
  const cartHydrated = useCartHydrated();
  const loading = !preorder && !cartHydrated;
  /** The pre-order was refused because it can be bought normally now. */
  const backInStock = Boolean(preorder && preorder.available > 0);

  const money = (amount: number) => (unpriced ? "…" : formatPrice(amount));
  const moneyOrSkeleton = (amount: number, className: string) =>
    loading ? (
      <Skeleton aria-hidden="true" className={`ml-auto ${className}`} />
    ) : (
      money(amount)
    );

  // Delivery can only be priced once a district is picked, so until then the
  // summary says so rather than quoting a number it might have to revise. Free
  // delivery goes by the subtotal before the discount, as in placeOrder.
  const deliveryFee = district
    ? getDeliveryFee(getDeliveryZone(district), subtotal, rates)
    : null;
  const total = subtotal - (discount?.amount ?? 0) + (deliveryFee ?? 0);
  const memberSaving = discountAmount(subtotal, memberOfferPercent);
  const showMemberOffer =
    memberSaving > 0 && memberOfferPercent > (discount?.percent ?? 0);
  const shortfall = amountToFreeDelivery(subtotal, rates.freeDeliveryThreshold);

  return (
    <aside className="chrome-panel font-plain p-5 md:p-7 lg:sticky lg:top-32">
      <h2 className="chrome-display text-[clamp(1.9rem,3.2vw,2.5rem)]">
        Order summary
      </h2>

      <ul className="border-border mt-6 border-y">
        {items.map((line) => (
          <li
            key={lineKey(line)}
            className="border-border flex items-center gap-4 border-b py-4 last:border-b-0"
          >
            {/* A light well: product photos are shot on white. */}
            <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-[6px] bg-[#ececea]">
              <Image
                src={line.thumbnail || "/image-placeholder.jpg"}
                alt=""
                fill
                sizes="56px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-foreground text-[14px] leading-snug font-semibold">
                {line.name}
              </p>
              {line.color && (
                <p className="text-on-surface-variant mt-0.5 flex items-center gap-1.5 text-[12px]">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 border border-white/30"
                    style={{ backgroundColor: line.hex }}
                  />
                  {line.color}
                </p>
              )}
              {preorder ? (
                <QuantityStepper
                  qty={preorder.qty}
                  setQty={preorder.setQty}
                  disabled={pending}
                  label={lineLabel(line)}
                />
              ) : (
                <p
                  className={`mt-1 text-[11px] font-semibold tracking-widest uppercase ${
                    line.qty > 0
                      ? "text-on-surface-variant"
                      : "text-destructive"
                  }`}
                >
                  {line.qty > 0 ? `Qty ${line.qty}` : "Sold out"}
                </p>
              )}
            </div>
            <p className="text-foreground shrink-0 text-[14px] tabular-nums">
              {line.qty > 0 ? money(line.price * line.qty) : "—"}
            </p>
          </li>
        ))}
      </ul>

      {preorder && (
        <p className="mt-5 rounded-[10px] border border-[#f2c94c]/40 bg-[#f2c94c]/[0.07] px-4 py-3 text-[14px] leading-relaxed text-[#f5d77a]">
          Pre-order. <PromisedDate />.
        </p>
      )}

      {unavailable && unavailable.length > 0 && (
        <div
          role="alert"
          className="border-destructive/50 bg-destructive/10 mt-6 border p-4"
        >
          <p className="text-destructive text-[12px] font-semibold tracking-widest uppercase">
            Some pieces are no longer available
          </p>
          {notice && (
            <p className="text-on-surface-variant mt-2 text-[13px] leading-relaxed">
              {notice}
            </p>
          )}
          <ul className="mt-3 flex flex-col gap-3">
            {unavailable.map((line) => (
              <li key={lineKey(line)} className="text-[14px]">
                <p className="text-foreground">
                  {/* Named with its colour: "sold out" against a bare product
                      name is unreadable when the cart holds two of them. */}
                  {lineLabel(line)}:{" "}
                  {line.available === 0
                    ? "sold out"
                    : `only ${line.available} left, you asked for ${line.requested}`}
                </p>
                <div className="mt-1.5 flex gap-4">
                  {line.available > 0 && (
                    <button
                      type="button"
                      onClick={() => setQty(lineKey(line), line.available)}
                      className="text-foreground text-[12px] font-semibold tracking-widest uppercase underline underline-offset-4"
                    >
                      Reduce to {line.available}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(lineKey(line))}
                    className="text-on-surface-variant hover:text-foreground text-[12px] font-semibold tracking-widest uppercase underline underline-offset-4"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <CouponBox
        coupon={coupon}
        discount={discount}
        pending={pending}
        inputRef={couponInputRef}
      />

      <dl className="mt-6 flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <dt className="text-on-surface-variant text-[15px]">Subtotal</dt>
          <dd className="text-foreground text-[15px] tabular-nums">
            {moneyOrSkeleton(subtotal, "h-4 w-16")}
          </dd>
        </div>
        {discount && (
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-on-surface-variant min-w-0 text-[15px] wrap-anywhere">
              {discountLabel(discount)}
            </dt>
            <dd className="text-foreground shrink-0 text-[15px] tabular-nums">
              −{money(discount.amount)}
            </dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-on-surface-variant text-[15px]">Delivery</dt>
          <dd className="text-foreground text-right text-[15px] tabular-nums">
            {deliveryFee === null
              ? "Select your district"
              : deliveryFee === 0
                ? "Free"
                : moneyOrSkeleton(deliveryFee, "h-4 w-14")}
          </dd>
        </div>
        {loading ? (
          <Skeleton aria-hidden="true" className="h-3.5 w-48" />
        ) : (
          shortfall > 0 &&
          !preorder &&
          !unpriced && (
            <p className="text-on-surface-variant text-[12px] leading-relaxed">
              Add {formatPrice(shortfall)} more for free delivery.
            </p>
          )
        )}
      </dl>

      <div className="chrome-rule mt-6 flex items-baseline justify-between pt-5">
        <span className="text-foreground text-[12px] font-semibold tracking-widest uppercase">
          Total
        </span>
        {loading ? (
          <Skeleton aria-hidden="true" className="h-[30px] w-28" />
        ) : (
          <span className="text-foreground text-right text-[30px] leading-none font-semibold tracking-tight tabular-nums">
            {money(total)}
            {/* Delivery isn't priced yet, so the figure is not the final one.
                Its own line on small phones, inline beside the total from sm. */}
            {deliveryFee === null && !unpriced && (
              <span className="text-on-surface-variant block pt-1.5 text-[12px] leading-none font-normal tracking-normal sm:ml-1.5 sm:inline sm:pt-0">
                + delivery
              </span>
            )}
          </span>
        )}
      </div>

      {showMemberOffer && !unpriced && (
        <p className="text-on-surface-variant mt-3 text-[13px] leading-relaxed">
          Members save {formatPrice(memberSaving)} on this order.{" "}
          <button
            type="button"
            onClick={() => onOpenAccount("signup")}
            className="text-foreground focus-visible:ring-ring/50 py-1 underline underline-offset-4 outline-none focus-visible:ring-3"
          >
            Create account
          </button>
        </p>
      )}

      {discountNotice && (
        <p
          ref={discountNoticeRef}
          role="alert"
          className={
            backInStock
              ? "mt-6 rounded-[10px] border border-[#f2c94c]/40 bg-[#f2c94c]/[0.07] px-4 py-3 text-[14px] leading-relaxed text-[#f5d77a]"
              : "border-destructive/50 bg-destructive/10 text-destructive mt-6 border px-4 py-3 text-[14px] leading-relaxed"
          }
        >
          {discountNotice}
        </p>
      )}

      {preorder && backInStock ? (
        <BuyInStockButton
          piece={preorder.piece}
          available={preorder.available}
          qty={preorder.qty}
          className="chrome-cta focus-visible:outline-ring mt-4 h-14 w-full text-[11px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2"
        />
      ) : (
        <button
          type="submit"
          disabled={pending || blocked || unpriced || sellable.length === 0}
          className="chrome-cta focus-visible:outline-ring mt-6 h-14 w-full text-[11px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Placing your order…
            </>
          ) : (
            <>
              {preorder ? "Place pre-order" : "Complete Order"}
              <ArrowUpRight
                className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </>
          )}
        </button>
      )}

      <p className="text-on-surface-variant mt-4 flex items-center justify-center gap-2 text-[12px]">
        <Truck className="size-3.5" aria-hidden="true" />
        Pay in cash when it arrives
      </p>
    </aside>
  );
}

/** Same boxed cells as the cart sheet's stepper (CartLine). */
function QuantityStepper({
  qty,
  setQty,
  disabled,
  label,
}: {
  qty: number;
  setQty: (qty: number) => void;
  /** While an order is being placed. */
  disabled: boolean;
  label: string;
}) {
  const step =
    "text-foreground hover:bg-foreground hover:text-background focus-visible:ring-ring/50 flex size-8 items-center justify-center transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="border-input mt-2 inline-flex items-stretch border">
      <button
        type="button"
        onClick={() => setQty(qty - 1)}
        disabled={disabled || qty <= 1}
        aria-label={`Decrease quantity of ${label}`}
        className={step}
      >
        <Minus className="size-3.5" aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className="border-input flex min-w-9 items-center justify-center border-x text-[13px] tabular-nums"
      >
        {qty}
      </span>
      <button
        type="button"
        onClick={() => setQty(qty + 1)}
        disabled={disabled || qty >= MAX_LINE_QTY}
        aria-label={`Increase quantity of ${label}`}
        className={step}
      >
        <Plus className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
