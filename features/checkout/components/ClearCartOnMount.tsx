"use client";

import { useEffect } from "react";
import { useCartStore } from "@/features/cart/lib/cartStore";
import { clearCheckoutDraft } from "@/features/checkout/lib/checkout-draft";
import { clearPreorderLine } from "@/features/checkout/lib/use-preorder-line";

/**
 * Empties the cart once the success page is on screen.
 *
 * It can't be done in `placeOrder` — the cart lives in localStorage and the
 * server has no reach into it — and it must not be done optimistically on
 * submit, because a rejected order (a line that sold out mid-checkout) has to
 * leave the cart intact so the customer can fix it and retry.
 *
 * A saved checkout draft (an address and phone number) is done with now too.
 *
 * A pre-order never came from the cart, so it leaves the cart alone and clears
 * only its own saved quantity and key.
 */
export default function ClearCartOnMount({
  orderNumber,
  preorderVariantId,
}: {
  /** Re-clears if a second order lands on this page in the same session. */
  orderNumber: string;
  /** Set when the order is a pre-order: the colourway it was for. */
  preorderVariantId?: string;
}) {
  const clear = useCartStore((state) => state.clear);

  useEffect(() => {
    if (preorderVariantId) clearPreorderLine(preorderVariantId);
    else clear();
    clearCheckoutDraft();
  }, [clear, orderNumber, preorderVariantId]);

  return null;
}
