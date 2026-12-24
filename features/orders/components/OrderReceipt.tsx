import Image from "next/image";
import { discountLabel } from "@/features/checkout/lib/discount";
import { formatOrderDate } from "@/lib/datetime";
import { ORDER_STATUS_TONE } from "@/features/orders/lib/order-status";
import { formatPrice } from "@/features/products/lib/format";
import { formatBdPhone } from "@/features/orders/lib/phone";
import type { OrderDTO } from "@/features/orders/lib/order-types";

/**
 * The itemised order, shared by /checkout/success, /track and
 * /my-orders/[orderNumber].
 *
 * A server component with no interactivity: every value comes from the order's
 * own snapshot, so nothing here can drift when a product is later renamed,
 * repriced or archived. Labels are in the chrome label face; every value —
 * names, money, the address — stays in the plain face so it reads at a glance.
 */
export default function OrderReceipt({ order }: { order: OrderDTO }) {
  const { shippingAddress: address } = order;

  return (
    <div className="chrome-panel font-plain overflow-hidden">
      {order.preorder && (
        <div className="border-border flex items-baseline justify-between gap-4 border-b px-5 py-4 md:px-6">
          <p className="chrome-label text-foreground">Pre-order</p>
          {/* A date still to come only makes sense while it is on its way. */}
          {ORDER_STATUS_TONE[order.status] === "live" && (
            <p className="text-foreground text-right text-[14px]">
              Delivered by {formatOrderDate(order.preorder.promisedAt)}
            </p>
          )}
        </div>
      )}
      <ul className="divide-border divide-y">
        {order.items.map((item) => (
          <li
            key={`${item.productId}-${item.sku}`}
            className="flex items-center gap-4 px-5 py-5 md:gap-5 md:px-6"
          >
            {/* Light well: product photos are shot on white. */}
            <div className="relative size-16 shrink-0 overflow-hidden rounded-[6px] bg-[#ececea]">
              <Image
                src={item.thumbnail || "/image-placeholder.jpg"}
                alt=""
                fill
                sizes="64px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 text-left">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-white/55 uppercase">
                {item.sku}
              </p>
              <p className="text-foreground mt-1 text-[15px] leading-snug">
                {item.name}
              </p>
              {item.color && (
                <p className="mt-0.5 text-[13px] text-white/60">{item.color}</p>
              )}
              <p className="mt-0.5 text-[13px] text-white/60 tabular-nums">
                {formatPrice(item.price)} × {item.qty}
              </p>
            </div>
            <p className="text-foreground shrink-0 text-[15px] tabular-nums">
              {formatPrice(item.lineTotal)}
            </p>
          </li>
        ))}
      </ul>

      <dl className="border-border flex flex-col gap-3 border-t px-5 py-5 text-left md:px-6">
        <div className="flex items-baseline justify-between">
          <dt className="text-[14px] text-white/65">Subtotal</dt>
          <dd className="text-foreground text-[14px] tabular-nums">
            {formatPrice(order.subtotal)}
          </dd>
        </div>
        {order.discount && (
          <div className="flex items-baseline justify-between gap-4">
            {/* Codes are case-sensitive: never uppercase this label. */}
            <dt className="min-w-0 text-[14px] [overflow-wrap:anywhere] text-white/65">
              {discountLabel(order.discount)}
            </dt>
            <dd className="text-foreground shrink-0 text-[14px] tabular-nums">
              −{formatPrice(order.discount.amount)}
            </dd>
          </div>
        )}
        <div className="flex items-baseline justify-between">
          <dt className="text-[14px] text-white/65">Delivery</dt>
          <dd className="text-foreground text-[14px] tabular-nums">
            {order.deliveryFee === 0 ? "Free" : formatPrice(order.deliveryFee)}
          </dd>
        </div>
        <div className="border-border mt-2 flex items-end justify-between gap-4 border-t pt-4">
          <dt className="chrome-label text-foreground">
            Total due on delivery
          </dt>
          <dd className="text-foreground text-[24px] leading-none font-semibold tabular-nums">
            {formatPrice(order.totalAmount)}
          </dd>
        </div>
      </dl>

      <div className="border-border border-t bg-white/[0.02] px-5 py-5 text-left md:px-6">
        <p className="chrome-label text-white/55">Delivering to</p>
        <p className="text-foreground mt-3 text-[14px] leading-relaxed">
          {address.fullName}
          <br />
          {address.street}
          <br />
          {address.thana}, {address.district}, {address.division}
          <br />
          <span className="tabular-nums">{formatBdPhone(address.phone)}</span>
        </p>
        {address.notes && (
          <p className="mt-3 border-l border-white/25 pl-3 text-[13px] leading-relaxed text-white/60">
            “{address.notes}”
          </p>
        )}
      </div>
    </div>
  );
}
