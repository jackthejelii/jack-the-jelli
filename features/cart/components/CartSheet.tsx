"use client";

import AppLink from "@/components/layout/AppLink";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  cartCount,
  cartSubtotal,
  useCartHydrated,
  useCartStore,
} from "@/features/cart/lib/cartStore";
import { useCartRevalidation } from "@/features/cart/hooks/useCartRevalidation";
import { lineKey } from "@/features/cart/lib/types";
import CartLine from "@/features/cart/components/CartLine";
import { amountToFreeDelivery } from "@/features/checkout/lib/delivery";
import { formatPrice } from "@/features/products/lib/format";

/**
 * The slide-over cart. Mounted once in the NavBar rather than per page, so the
 * open/closed state and the revalidation it triggers survive navigation.
 *
 * There is deliberately no /cart page — this plus /checkout is the whole flow.
 *
 * The free-delivery threshold arrives as a prop from the NavBar rather than
 * being imported: it is a shop setting now, and this component runs in the
 * browser. Only the one number is passed, not the whole settings object.
 */
export default function CartSheet({
  freeDeliveryThreshold,
}: {
  freeDeliveryThreshold: number;
}) {
  const isOpen = useCartStore((state) => state.isOpen);
  const setOpen = useCartStore((state) => state.setOpen);
  const closeCart = useCartStore((state) => state.closeCart);
  const items = useCartStore((state) => state.items);
  const withdrawn = useCartStore((state) => state.withdrawn);
  const hydrated = useCartHydrated();
  const pathname = usePathname();

  // Re-prices and re-checks stock every time the sheet is opened.
  useCartRevalidation(isOpen);

  // /checkout renders its own summary, and leaving the sheet open over it
  // would put two live copies of the cart on screen at once.
  useEffect(() => {
    if (pathname.startsWith("/checkout")) closeCart();
  }, [pathname, closeCart]);

  // Until the persisted cart is read back, the sheet must render what the
  // server rendered: nothing.
  const lines = hydrated ? items : [];
  const count = cartCount(lines);
  const subtotal = cartSubtotal(lines);
  const shortfall = amountToFreeDelivery(subtotal, freeDeliveryThreshold);
  const hasSoldOut = lines.some((line) => line.maxQty === 0);

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      {/* The shadcn primitive slides in on `ease-in-out`, which is the one
          curve the rest of the site never uses. Overridden here rather than in
          components/ui/sheet.tsx so the primitive stays what the CLI
          generated: same distance, same duration band, the site's curve. */}
      <SheetContent
        side="right"
        className="bg-background ease-editorial border-border w-full gap-0 border-l p-0 duration-300 sm:max-w-md [&>[data-slot=sheet-close]]:top-5 [&>[data-slot=sheet-close]]:right-5 [&>[data-slot=sheet-close]]:rounded-none"
      >
        {/* Display-type head over a 3px rule, as the homepage's section heads.
            The count rides as a label rather than a sentence. */}
        <SheetHeader className="border-border gap-0 border-b px-6 pt-7 pb-6">
          <SheetDescription className="chrome-label text-white/50">
            {count === 0
              ? "(00) — Empty"
              : `(${String(count).padStart(2, "0")}) — ${count === 1 ? "piece" : "pieces"}`}
          </SheetDescription>
          <SheetTitle className="chrome-display mt-3 text-[clamp(2.6rem,9vw,3.5rem)] font-normal">
            Your Cart
          </SheetTitle>
        </SheetHeader>

        {/* Rendered above both branches on purpose: withdrawing the only line
            empties the cart, and that is exactly when the explanation matters
            most. Safe for hydration — `withdrawn` is never persisted, so the
            server and the client's first paint both start empty. */}
        {withdrawn.length > 0 && (
          <p
            role="status"
            className="font-plain border-border text-on-surface-variant border-b px-6 py-4 text-[13px] leading-relaxed"
          >
            {withdrawn.length === 1
              ? `${withdrawn[0]} is no longer available and has been removed.`
              : `${withdrawn.length} pieces are no longer available and have been removed.`}
          </p>
        )}

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
            <p className="chrome-display chrome-outline-text text-[clamp(2.4rem,10vw,3.25rem)]">
              Nothing
              <br />
              here yet
            </p>
            <p className="font-plain text-on-surface-variant max-w-[30ch] text-[14px] leading-relaxed">
              Every piece is made in small numbers.
            </p>
            <AppLink
              href="/collection"
              onClick={closeCart}
              className="chrome-cta chrome-label mt-2 h-14 w-60"
            >
              Browse the collection
              <ArrowUpRight
                className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </AppLink>
          </div>
        ) : (
          <>
            <ul data-lenis-prevent className="flex-1 overflow-y-auto px-6">
              {lines.map((line) => (
                <CartLine
                  key={lineKey(line)}
                  line={line}
                  onNavigate={closeCart}
                />
              ))}
            </ul>

            <div className="font-plain border-border border-t px-6 pt-5 pb-6">
              <div className="chrome-rule flex items-baseline justify-between pt-4">
                <span className="text-on-surface-variant text-[12px] font-semibold tracking-[0.1em] uppercase">
                  Subtotal
                </span>
                <span className="text-foreground text-[22px] font-semibold tracking-tight tabular-nums">
                  {formatPrice(subtotal)}
                </span>
              </div>

              <p className="text-on-surface-variant mt-2 text-[13px] leading-relaxed">
                {shortfall > 0
                  ? `Delivery calculated at checkout. Free above ${formatPrice(freeDeliveryThreshold)}.`
                  : "Delivery is on us."}
              </p>

              {hasSoldOut && (
                <p className="text-destructive mt-3 text-[13px]" role="alert">
                  Remove the sold-out piece to continue.
                </p>
              )}

              {hasSoldOut ? (
                <span
                  aria-disabled="true"
                  className="chrome-cta chrome-label mt-5 h-14 w-full"
                >
                  Checkout
                </span>
              ) : (
                <AppLink
                  href="/checkout"
                  onClick={closeCart}
                  className="chrome-cta chrome-label mt-5 h-14 w-full"
                >
                  Checkout
                  <ArrowUpRight
                    className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </AppLink>
              )}

              <button
                type="button"
                onClick={closeCart}
                className="chrome-label text-on-surface-variant hover:text-foreground mt-4 w-full py-1 transition-colors duration-300"
              >
                Continue shopping
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
