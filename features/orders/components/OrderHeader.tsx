import { PAYMENT_STATUS_COPY } from "@/features/orders/lib/order-status";
import type { OrderDTO } from "@/features/orders/lib/order-types";

/**
 * The heading block over an order: a numbered eyebrow, "Order" in the display
 * face, then the order number, date and payment in the plain face — those are
 * values people read back over the phone, so they don't go in a display font.
 *
 * `as` lets /my-orders/[orderNumber] spend its h1 here while /track, whose h1
 * is the hero, renders an h2.
 */
export default function OrderHeader({
  order,
  as: Heading = "h2",
  eyebrow,
}: {
  order: OrderDTO;
  as?: "h1" | "h2";
  eyebrow: string;
}) {
  return (
    <header className="border-border flex flex-wrap items-end justify-between gap-x-8 gap-y-6 border-b pb-8">
      <div>
        <p className="chrome-label text-white/55">{eyebrow}</p>
        <Heading className="mt-3">
          <span className="chrome-display block text-[clamp(2.6rem,7vw,5.5rem)]">
            Order
          </span>
          <span className="font-plain mt-4 block text-[18px] tracking-[0.1em] md:text-[20px]">
            {order.orderNumber}
          </span>
        </Heading>
      </div>

      <dl className="font-plain flex gap-8 text-[14px]">
        <div className="chrome-rule">
          <dt className="chrome-label mt-1 text-white/55">Placed</dt>
          <dd className="mt-2">
            {new Date(order.placedAt ?? order.createdAt).toLocaleDateString(
              "en-GB",
              { day: "numeric", month: "long", year: "numeric" },
            )}
          </dd>
        </div>
        <div className="chrome-rule">
          <dt className="chrome-label mt-1 text-white/55">Payment</dt>
          <dd className="mt-2">
            {PAYMENT_STATUS_COPY[order.paymentStatus].customer}
          </dd>
        </div>
      </dl>
    </header>
  );
}
