import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getSession } from "@/lib/auth-guard";
import { formatOrderDate } from "@/lib/datetime";
import { firstParam } from "@/lib/search-params";
import { getMemberDiscountPercent, getSettings } from "@/lib/settings";
import { hasReceiptFor } from "@/features/checkout/lib/receipt";
import ClearCartOnMount from "@/features/checkout/components/ClearCartOnMount";
import TrackPurchase from "@/features/tracking/components/TrackPurchase";
import styles from "@/features/checkout/components/checkout.module.css";
import ChromeField from "@/features/homepage/components/ChromeField";
import OrderReceipt from "@/features/orders/components/OrderReceipt";
import {
  getOrderByNumber,
  getOrderForUser,
} from "@/features/orders/lib/orders";

export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false, follow: false },
};

const WHAT_HAPPENS_NEXT = [
  {
    title: "We call to confirm",
    body: "Someone from the workshop will ring the number you gave, usually within a few hours, to confirm the order before anything is packed.",
  },
  {
    title: "Your piece is prepared",
    body: "Once confirmed, it's checked, wrapped and handed to the courier.",
  },
  {
    title: "You pay on delivery",
    body: "Please keep the exact total in cash ready for the courier.",
  },
];

/**
 * Reachable two ways, and only two:
 *   - the signed receipt cookie placeOrder just set (guests), or
 *   - the order being attached to the signed-in user's account.
 *
 * The order number in the URL is never sufficient on its own — otherwise this
 * page would hand a stranger's address and phone number to anyone who guessed
 * a number.
 */
export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string | string[] }>;
}) {
  const { order: requestedOrder } = await searchParams;
  const orderNumber = firstParam(requestedOrder)?.trim() ?? "";

  const session = await getSession();
  const order = orderNumber
    ? (await hasReceiptFor(orderNumber))
      ? await getOrderByNumber(orderNumber)
      : session
        ? await getOrderForUser(orderNumber, session.user.id)
        : null
    : null;

  if (!order) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center px-5 pt-40 pb-40 text-center md:px-16">
        <h1 className="chrome-display text-[clamp(2.6rem,7vw,5.5rem)]">
          We can&apos;t show
          <br />
          <span className="chrome-outline-text">that order</span>
        </h1>
        <p className="font-plain text-on-surface-variant mt-6 max-w-md text-[15px] leading-relaxed">
          This confirmation link has expired, or it belongs to another browser.
          You can still look the order up with its number and the phone number
          you gave.
        </p>
        <Link href="/track" className="chrome-cta chrome-label mt-10 h-14 w-56">
          Track an order
          <ArrowUpRight
            className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
            strokeWidth={2}
            aria-hidden="true"
          />
        </Link>
      </div>
    );
  }

  // Only the guest panel mentions it. getSettings() is a cached read, so this
  // adds no request-time work to a page that is already dynamic.
  const memberPercent = session
    ? 0
    : getMemberDiscountPercent(await getSettings());

  return (
    <div className="pt-28 pb-32 md:pt-32">
      {/* The cart is only emptied here — a rejected order has to leave it
          intact so the customer can fix a line and retry. */}
      <ClearCartOnMount
        orderNumber={order.orderNumber}
        preorderVariantId={
          order.preorder ? order.items[0]?.variantId : undefined
        }
      />
      {/* Browser Purchase for the Pixel and GA4 — once per order, only soon
          after placement. Product IDs, prices, colours and the discount only:
          nothing about the customer is passed down. */}
      <TrackPurchase
        orderNumber={order.orderNumber}
        placedAt={order.placedAt ?? order.createdAt}
        subtotal={order.subtotal}
        discount={
          order.discount && {
            amount: order.discount.amount,
            code: order.discount.code,
          }
        }
        deliveryFee={order.deliveryFee}
        items={order.items.map((item) => ({
          productId: item.productId,
          name: item.name,
          color: item.color,
          price: item.price,
          qty: item.qty,
        }))}
      />

      {/* ======================================================= CHROME BAND */}
      <div className="px-2 md:px-3">
        <section className="chrome-frame flex min-h-[64svh] flex-col items-center justify-center px-4 py-16 text-center md:py-20">
          <ChromeField seed={0.61} className="absolute inset-0" />
          <div className={styles.shade} />
          <div className="chrome-grain" />

          <div className="relative z-10 flex w-full flex-col items-center">
            <h1 className="chrome-display text-[clamp(3.2rem,11vw,10rem)] [text-shadow:0_2px_24px_rgba(0,0,0,0.35)]">
              <span className={styles.mask}>
                <span style={{ "--d": "120ms" } as React.CSSProperties}>
                  Order
                </span>
              </span>
              <span className={styles.mask}>
                <span style={{ "--d": "240ms" } as React.CSSProperties}>
                  confirmed
                </span>
              </span>
            </h1>
            <p
              className={`${styles.fadeIn} font-plain mt-6 max-w-md text-[15px] leading-relaxed text-white/85`}
              style={{ "--d": "600ms" } as React.CSSProperties}
            >
              {order.preorder
                ? `Your pre-order is in. We will deliver it by ${formatOrderDate(order.preorder.promisedAt)}.`
                : "Your acquisition has been secured. We are preparing your piece with the utmost care."}
            </p>

            {/* The one number worth writing down, on a solid plate so it
                reads against any frame of the chrome behind it. */}
            <div
              className={`${styles.fadeIn} font-plain mt-10 flex min-w-64 flex-col items-center gap-2 border border-white/20 bg-black/70 px-8 py-5 backdrop-blur-md`}
              style={{ "--d": "750ms" } as React.CSSProperties}
            >
              <span className="text-[11px] font-semibold tracking-[0.12em] text-white/60 uppercase">
                Order Number
              </span>
              <span className="text-foreground text-[22px] font-semibold tracking-[0.15em] tabular-nums">
                {order.orderNumber}
              </span>
            </div>

            <div
              className={`${styles.fadeIn} mt-8 flex flex-wrap items-center justify-center gap-3`}
              style={{ "--d": "900ms" } as React.CSSProperties}
            >
              <Link
                href={`/track?order=${encodeURIComponent(order.orderNumber)}`}
                className="chrome-cta chrome-label h-14 w-56"
              >
                Track this order
                <ArrowUpRight
                  className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/collection"
                className="chrome-label inline-flex h-14 w-56 items-center justify-center border border-white/70 bg-black/40 text-white backdrop-blur-sm transition-colors duration-300 hover:bg-white hover:text-black"
              >
                Continue shopping
              </Link>
            </div>
          </div>
        </section>
      </div>

      <div className="mx-auto mt-20 max-w-5xl px-5 md:mt-28 md:px-6">
        {/* ================================================ WHAT HAPPENS NEXT */}
        <section>
          <ol className="grid gap-8 md:grid-cols-3 md:gap-6">
            {WHAT_HAPPENS_NEXT.map((step) => (
              <li key={step.title} className="chrome-rule">
                <h2 className="chrome-display mt-2 text-[26px] md:text-[30px]">
                  {step.title}
                </h2>
                <p className="font-plain text-on-surface-variant mt-3 max-w-xs text-[14px] leading-relaxed">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* ====================================================== YOUR ORDER */}
        <section className="mt-20 md:mt-24">
          <h2 className="chrome-display mb-8 text-[clamp(2.2rem,5vw,4rem)]">
            Receipt
          </h2>
          <OrderReceipt order={order} />
        </section>

        {/* Offered after the order, never as a gate — the whole point of the
            guest-first flow is that this screen is the first time an account
            is even mentioned. */}
        {!session && (
          <section className="chrome-panel mt-16 flex flex-col gap-6 p-6 md:flex-row md:items-end md:justify-between md:p-8">
            <div>
              <h2 className="chrome-display text-[clamp(1.9rem,3.6vw,2.75rem)]">
                Keep track of this order
              </h2>
              {/* Deliberately makes no promise about the email matching: the
                  order is attached from this browser's receipt cookie, not by
                  address, so it works even when checkout was completed
                  without one. */}
              <p className="font-plain text-on-surface-variant mt-3 max-w-lg text-[14px] leading-relaxed">
                Create an account and this order comes with it, plus every
                future one, under My Orders. Any email will do; the order is
                carried across from this browser.
                {memberPercent > 0 &&
                  ` Log in before your next order and you get ${memberPercent}% off your pieces.`}
              </p>
            </div>
            <Link
              href={`/register?claim=${encodeURIComponent(order.orderNumber)}`}
              className="chrome-cta chrome-label h-14 w-56 shrink-0"
            >
              Create an account
              <ArrowUpRight
                className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
