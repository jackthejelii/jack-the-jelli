"use client";

import Image from "next/image";
import AppLink from "@/components/layout/AppLink";
import { Minus, Plus, X } from "lucide-react";
import {
  lineLabel,
  useCartStore,
  type CartItem,
} from "@/features/cart/lib/cartStore";
import { MAX_LINE_QTY } from "@/features/cart/lib/limits";
import { lineKey } from "@/features/cart/lib/types";
import { formatPrice } from "@/features/products/lib/format";

/**
 * One line in the cart sheet. Split out of CartSheet because it owns the
 * stepper's bounds logic, which is fiddly enough to be worth reading on its
 * own.
 */
export default function CartLine({
  line,
  onNavigate,
}: {
  line: CartItem;
  /** Closes the sheet when the piece's own page is opened from inside it. */
  onNavigate: () => void;
}) {
  const setQty = useCartStore((state) => state.setQty);
  const removeItem = useCartStore((state) => state.removeItem);

  // maxQty is only known once revalidateCart has run; until then the stepper
  // trusts the global ceiling rather than blocking the customer.
  const ceiling = Math.min(line.maxQty ?? MAX_LINE_QTY, MAX_LINE_QTY);
  const soldOut = line.maxQty === 0;

  // The line is addressed by the (product, colour) pair everywhere — passing a
  // bare product id here would move both colourways of a piece at once.
  const key = lineKey(line);
  // Every announcement names the colour too, or a shopper holding two of the
  // same wallet hears "Remove ABC Bifold" twice with no way to tell them apart.
  const label = lineLabel(line);

  return (
    <li
      className={`border-border flex gap-4 border-b py-5 last:border-b-0 ${
        soldOut ? "opacity-60" : ""
      }`}
    >
      <AppLink
        href={`/collection/${line.slug}`}
        onClick={onNavigate}
        tabIndex={-1}
        aria-hidden="true"
        // A light well: product photos are shot on white.
        className="relative h-24 w-20 shrink-0 overflow-hidden rounded-[6px] bg-[#ececea]"
      >
        <Image
          src={line.thumbnail || "/image-placeholder.jpg"}
          alt=""
          fill
          sizes="80px"
          className="object-cover"
        />
      </AppLink>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <AppLink
            href={`/collection/${line.slug}`}
            onClick={onNavigate}
            className="text-foreground text-[14px] leading-snug font-semibold tracking-tight uppercase transition-opacity duration-300 hover:opacity-70"
          >
            {line.name}
          </AppLink>
          <button
            type="button"
            onClick={() => removeItem(key)}
            aria-label={`Remove ${label} from cart`}
            className="text-on-surface-variant hover:text-foreground focus-visible:ring-ring/50 -m-1.5 shrink-0 p-1.5 transition-colors duration-300 outline-none focus-visible:ring-3"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* The swatch is decorative — the colour is spelled out beside it, so
            the line never depends on a shopper telling black from navy in a
            10px square. */}
        {line.color && (
          <p className="font-plain text-on-surface-variant mt-1 flex items-center gap-1.5 text-[12px] tracking-wide">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 border border-white/30"
              style={{ backgroundColor: line.hex }}
            />
            {line.color}
          </p>
        )}

        <p className="font-plain text-on-surface-variant mt-1 text-[13px] tabular-nums">
          {formatPrice(line.price)}
        </p>

        {soldOut ? (
          <p className="chrome-label text-destructive mt-auto pt-3">
            Sold out. Please remove
          </p>
        ) : (
          <div className="mt-auto flex items-end justify-between gap-3 pt-3">
            {/* Square controls: each step is its own boxed cell. */}
            <div className="border-input inline-flex items-stretch border">
              <button
                type="button"
                onClick={() => setQty(key, line.qty - 1)}
                aria-label={`Decrease quantity of ${label}`}
                className="text-foreground hover:bg-foreground hover:text-background focus-visible:ring-ring/50 flex size-8 items-center justify-center transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-inset"
              >
                <Minus className="size-3.5" aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                className="font-plain border-input flex min-w-9 items-center justify-center border-x text-[13px] tabular-nums"
              >
                {line.qty}
              </span>
              <button
                type="button"
                onClick={() => setQty(key, line.qty + 1)}
                disabled={line.qty >= ceiling}
                aria-label={`Increase quantity of ${label}`}
                className="text-foreground hover:bg-foreground hover:text-background focus-visible:ring-ring/50 flex size-8 items-center justify-center transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-30"
              >
                <Plus className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <p className="font-plain text-foreground text-[14px] font-semibold tabular-nums">
              {formatPrice(line.price * line.qty)}
            </p>
          </div>
        )}

        {/* Only shown once the server has confirmed the shortfall — before
            revalidateCart runs, maxQty is undefined and nothing is claimed. */}
        {!soldOut && line.maxQty !== undefined && line.qty >= line.maxQty && (
          <p className="font-plain text-on-surface-variant mt-2 text-[11px] tracking-wide">
            Only {line.maxQty} remaining
          </p>
        )}
      </div>
    </li>
  );
}
