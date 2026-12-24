"use client";

import { useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import AppLink from "@/components/layout/AppLink";
import { cn } from "@/lib/utils";
import { lineLabel, useCartStore } from "@/features/cart/lib/cartStore";
import { findProductImage, flyToCart } from "@/features/cart/lib/fly-to-cart";
import { canPreorder } from "@/features/checkout/lib/preorder";
import { trackAddToCart } from "@/features/tracking/lib/track";

/**
 * What the button needs to put a line in the cart. Only the ids and `qty` are
 * ever authoritative — the rest is snapshotted so the sheet can render
 * instantly, and every figure is recomputed server-side at placement.
 */
export interface AddToCartProduct {
  id: string;
  slug: string;
  name: string;
  price: number;
  /** Turns "Sold out" into "Pre-order" — see canPreorder. */
  preordersEnabled: boolean;
}

/**
 * The colourway being added. Separate from the product because it is the half
 * that changes as the shopper clicks a swatch — and because stock, and so
 * whether this button is even usable, lives here rather than on the product.
 */
export interface AddToCartColorway {
  id: string;
  color: string;
  hex: string;
  stock: number;
  thumbnail?: string;
}

interface AddToCartButtonProps {
  product: AddToCartProduct;
  colorway: AddToCartColorway;
  /**
   * "detail" is the full-width primary CTA, "card" the compact grid variant,
   * and "sticky" the one in the mobile buy bar — same fill, shorter, and
   * without the arrow, because it sits beside the price rather than under a
   * column of copy.
   */
  variant?: "card" | "detail" | "sticky";
  className?: string;
}

export default function AddToCartButton({
  product,
  colorway,
  variant = "card",
  className,
}: AddToCartButtonProps) {
  const addItem = useCartStore((state) => state.addItem);
  const openCart = useCartStore((state) => state.openCart);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Stock is per colourway, so "sold out" is a statement about the selected
  // colour — a product with a sold-out black and a stocked tan is not sold out.
  const soldOut = colorway.stock <= 0;

  const handleClick = () => {
    // Read the image and start the flight before the store update, so the
    // measurement is taken against the layout the shopper actually clicked.
    flyToCart(findProductImage(buttonRef.current));

    addItem({
      productId: product.id,
      variantId: colorway.id,
      slug: product.slug,
      name: product.name,
      color: colorway.color,
      hex: colorway.hex,
      price: product.price,
      thumbnail: colorway.thumbnail,
      maxQty: colorway.stock,
    });
    trackAddToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      color: colorway.color,
    });
    // The toast is the whole confirmation. Opening the sheet here used to be,
    // but it interrupts the common case — adding several pieces from the grid
    // — by covering the grid after every click. The sheet is offered instead,
    // and stays something the shopper opens.
    toast("Added to your cart.", {
      // Names the colour: adding the tan wallet right after the black one must
      // not produce two identical toasts.
      description: lineLabel({ name: product.name, color: colorway.color }),
      action: { label: "View cart", onClick: openCart },
    });
  };

  const buttonClass = cn(
    // The homepage's white CTA box: solid off-white, inverting to an
    // outlined black box on hover (chrome-cta in app/globals.css).
    "chrome-cta chrome-label active:translate-y-px",
    "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
    variant === "detail" && "h-14 w-full",
    variant === "card" && "h-11 w-full px-3",
    variant === "sticky" && "h-12 shrink-0 px-6",
    className,
  );
  const arrow = variant === "detail" && (
    <ArrowUpRight
      className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
      strokeWidth={2}
      aria-hidden="true"
    />
  );

  // A pre-order is its own order, so this skips the cart and opens a checkout
  // for this one colourway.
  if (canPreorder(product, colorway)) {
    return (
      <AppLink
        href={`/checkout/pre-order/${colorway.id}`}
        // That page is rendered per request, and a grid holds many of these.
        prefetch={false}
        className={buttonClass}
      >
        Pre-order
        {arrow}
      </AppLink>
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleClick}
      disabled={soldOut}
      className={buttonClass}
    >
      {soldOut ? "Sold out" : "Add to cart"}
      {!soldOut && arrow}
    </button>
  );
}
