import { formatOrderDate } from "@/lib/datetime";
import AppLink from "@/components/layout/AppLink";
import { ArrowUpRight } from "lucide-react";
import OrderProgressRail from "@/features/orders/components/OrderProgressRail";
import {
  ORDER_STATUS_TONE,
  PAYMENT_STATUS_COPY,
} from "@/features/orders/lib/order-status";
import type { OrderSummaryDTO } from "@/features/orders/lib/order-types";
import { formatPrice } from "@/features/products/lib/format";

/**
 * One order in the signed-in history, opening its detail page.
 *
 * The whole row is a single link rather than a card with several targets —
 * there's exactly one thing to do with an order here, and one large hit area
 * beats three small ones on a phone.
 */
export default function OrderHistoryRow({ order }: { order: OrderSummaryDTO }) {
  const halted = ORDER_STATUS_TONE[order.status] === "halted";

  // Cash on delivery is the default and the only arrangement offered, so
  // saying so on every row is noise. The other three states are all news:
  // money that came back, money that never arrived, money that settled.
  const payment =
    order.paymentStatus === "pending"
      ? null
      : PAYMENT_STATUS_COPY[order.paymentStatus].customer;

  return (
    <li>
      <AppLink
        href={`/my-orders/${encodeURIComponent(order.orderNumber)}`}
        // The negative margin lets the hover fill bleed into the page gutter
        // instead of stopping flush with the text, which reads as a stray box.
        className={`group focus-visible:outline-ring relative -mx-4 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 px-4 py-7 transition-colors duration-300 hover:bg-white/[0.035] focus-visible:bg-white/[0.035] focus-visible:outline-2 focus-visible:-outline-offset-2 md:py-8 ${
          halted ? "opacity-80" : ""
        }`}
      >
        {/* A 3px white bar picks out the hovered row — the same mark as the
            chrome-rule over section heads. Scaled, not resized, so it stays
            on the compositor. */}
        <span
          aria-hidden="true"
          className="bg-foreground absolute inset-y-0 left-0 w-[3px] origin-top scale-y-0 transition-transform duration-300 group-hover:scale-y-100 group-focus-visible:scale-y-100"
        />

        <div className="font-plain min-w-0">
          <p className="text-foreground text-[17px] tracking-[0.08em] md:text-[18px]">
            {order.orderNumber}
          </p>
          <p className="mt-1.5 text-[13px] text-white/60">
            {formatOrderDate(order.createdAt)} · {order.itemCount}{" "}
            {order.itemCount === 1 ? "piece" : "pieces"}
          </p>
          {order.preorder && (
            <p className="text-foreground mt-1.5 text-[13px]">
              Pre-order
              {ORDER_STATUS_TONE[order.status] === "live" &&
                `, delivered by ${formatOrderDate(order.preorder.promisedAt)}`}
            </p>
          )}
        </div>

        {/* justify-between until there's room to gather status and total on the
            right: once this group wraps onto its own line it spans the full
            width, and holding both to the right edge would leave the rail
            stranded in the middle of it. */}
        <div className="flex flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-5 md:justify-end md:gap-x-12">
          <OrderProgressRail status={order.status} />

          <div className="flex items-center gap-5">
            <div className="font-plain text-right">
              <p className="text-foreground text-[18px] leading-none font-semibold tabular-nums">
                {formatPrice(order.totalAmount)}
              </p>
              {payment && (
                <p className="mt-2 text-[11px] font-semibold tracking-[0.08em] text-white/60 uppercase">
                  {payment}
                </p>
              )}
            </div>

            <span
              aria-hidden="true"
              className="group-hover:bg-foreground group-hover:text-background grid size-9 shrink-0 place-items-center border border-white/25 text-white/70 transition-colors duration-300"
            >
              <ArrowUpRight className="size-4" strokeWidth={2} />
            </span>
          </div>
        </div>
      </AppLink>
    </li>
  );
}
