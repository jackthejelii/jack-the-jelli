"use client";

import { useState } from "react";
import AppLink from "@/components/layout/AppLink";
import AddToCartButton from "@/features/products/components/AddToCartButton";
import ColorSwatches from "@/features/products/components/ColorSwatches";
import PopoutImage from "@/features/products/components/PopoutImage";
import ProductImage from "@/features/products/components/ProductImage";
import {
  canPreorder,
  PREORDER_DISCOUNT_PERCENT,
} from "@/features/checkout/lib/preorder";
import { formatTaka } from "@/features/products/lib/format";
import { productAlt } from "@/features/products/lib/product-text";
import { defaultVariant } from "@/features/products/lib/variants";
import { Product } from "@/features/products/lib/types";
import styles from "@/features/products/products.module.css";
import { cn } from "@/lib/utils";

export default function ProductCard({
  product,
  priority = false,
  variant = "default",
}: {
  product: Product;
  priority?: boolean;
  /**
   * "quiet" drops the action row and makes the whole tile one link — used
   * where the card is a suggestion rather than the page's primary CTA.
   */
  variant?: "default" | "quiet";
}) {
  const href = `/collection/${product.slug}`;

  // Opens on the first colourway that can actually be bought, so a tile whose
  // black sold out leads with the tan rather than with a dead "Sold out".
  const [selectedId, setSelectedId] = useState(
    () => defaultVariant(product.variants)?.id ?? "",
  );
  const selected =
    product.variants.find((colorway) => colorway.id === selectedId) ??
    product.variants[0];

  /*
   * data-product-frame marks the image box, data-product-caption the name and
   * price beneath it. They are styling hooks, like data-product-root below:
   * the homepage featured strip wipes the photograph in behind a clip-path,
   * retimes the hover zoom, and strikes the caption up out of its own clip a
   * beat later, and all three need to address the card from outside without
   * this component knowing where it is being used. The caption's two lines are
   * each wrapped in a span for the same reason — the clip goes on the line box
   * and the span is what travels inside it, so the strip can run the effect
   * without this file owning it. On both variants deliberately — a hook that
   * exists on only one of two identical boxes is a trap for whoever reaches
   * for it next.
   *
   * Both variants frame the image the same way: a square box, object-contain.
   * Square because a wallet is a landscape-shaped object -- the old aspect-4/5
   * was an apparel proportion that spent most of the card on empty space.
   * contain rather than cover because the source photos are not all one shape
   * (4:3, 3:4, 1:1 all exist in the catalogue today), and cover resolved that
   * by slicing up to 40% off the widest ones. Once every photo is shot to the
   * 1:1 spec in CLAUDE.md the two render identically, so this costs nothing
   * then and still fails safe if an off-spec file is ever uploaded.
   */

  // Sold out is about the colour on screen, same as the detail page.
  const stockTag =
    (selected?.stock ?? 0) > 0 ? null : (
      <StockTag preorder={!!selected && canPreorder(product, selected)} />
    );

  if (variant === "quiet") {
    // No swatch row: this whole tile is one link, and nesting a radiogroup
    // inside an anchor would make the colours unreachable by keyboard and
    // ambiguous by mouse. A suggestion shows the default colour and hands the
    // choice to the page it opens.
    return (
      <AppLink
        href={href}
        data-popout-host=""
        className={cn(
          "chrome-card group focus-visible:outline-ring block overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-4",
          styles.card,
        )}
      >
        <div
          data-product-frame=""
          className={cn(styles.well, "aspect-square rounded-t-[9px]")}
        >
          <PopoutImage>
            <ProductImage
              src={selected?.thumbnail || "/image-placeholder.jpg"}
              alt={productAlt(product, selected?.color)}
              // Always below the fold where this variant is used.
              loading="lazy"
              sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 70vw"
              className="object-contain"
            />
          </PopoutImage>
          {stockTag}
        </div>

        <Caption product={product} />
      </AppLink>
    );
  }

  return (
    // data-product-root marks the boundary AddToCartButton searches for the
    // image to fly to the cart — see features/cart/lib/fly-to-cart.ts.
    <div
      className={cn("chrome-card group flex h-full flex-col", styles.card)}
      data-product-root=""
      // Hovering anywhere on the card lifts the photo — see PopoutImage.
      data-popout-host=""
    >
      <AppLink
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="block overflow-hidden rounded-t-[9px]"
      >
        <div data-product-frame="" className={cn(styles.well, "aspect-square")}>
          <PopoutImage>
            <ProductImage
              // Keyed by the colourway so React swaps the element rather than
              // reusing it — without this the browser keeps painting the old
              // photograph until the new one has decoded. The remount is also
              // what puts the placeholder back while the new colour loads.
              key={selected?.id}
              src={selected?.thumbnail || "/image-placeholder.jpg"}
              alt={productAlt(product, selected?.color)}
              // priority is deprecated in Next 16 — see ProductGallery.tsx.
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              sizes="(min-width: 1024px) 25vw, 50vw"
              className="object-contain"
            />
          </PopoutImage>
          {stockTag}
        </div>
      </AppLink>

      <Caption product={product} href={href} />

      <div className="mt-auto flex flex-col gap-3 px-3 pb-3 md:px-4 md:pb-4">
        {/* Renders nothing at all for a one-colour piece — see ColorSwatches. */}
        <ColorSwatches
          variants={product.variants}
          selectedId={selected?.id ?? ""}
          onSelect={setSelectedId}
          preordersEnabled={product.preordersEnabled}
          size="sm"
        />

        {/* One button on a phone's two-up grid (the name above is the link to
            the page); both from sm up. */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {selected && (
            <AddToCartButton
              product={product}
              colorway={{
                id: selected.id,
                color: selected.color,
                hex: selected.hex,
                stock: selected.stock,
                thumbnail: selected.thumbnail,
              }}
            />
          )}
          <AppLink
            href={href}
            className="chrome-label border-border text-foreground hover:border-foreground focus-visible:outline-ring hidden h-11 items-center justify-center border px-3 transition-colors duration-(--motion-quick) focus-visible:outline-2 focus-visible:outline-offset-2 sm:inline-flex"
          >
            Details
          </AppLink>
        </div>
      </div>
    </div>
  );
}

/** Small black tag over the light well, as on the homepage drop. */
function StockTag({ preorder }: { preorder: boolean }) {
  return (
    <span className="chrome-label absolute top-2.5 right-2.5 bg-black px-1.5 py-0.5 text-white">
      {preorder ? `Pre-order ${PREORDER_DISCOUNT_PERCENT}% off` : "Sold out"}
    </span>
  );
}

/**
 * Category over name, price on the right — HomeDrop's caption. The name links
 * on the default card (its image link is hidden from AT); on the quiet card
 * the whole tile is already the link. Each line's text is wrapped in a span
 * for the data-product-caption hook described above.
 */
function Caption({ product, href }: { product: Product; href?: string }) {
  const name = (
    <h3
      className={cn(
        // Capped at 10cqw of the caption column so a ten-letter word such as
        // "Aftershock" fits; longer names wrap between words.
        "chrome-display mt-1.5 pb-px text-[min(17px,10cqw)] leading-none sm:text-[min(20px,10cqw)] md:text-[min(22px,10cqw)]",
        // Four-up collection grid.
        href &&
          "lg:text-[min(16px,10cqw)] xl:text-[min(20px,10cqw)] 2xl:text-[min(22px,10cqw)]",
      )}
    >
      <span>{product.name}</span>
    </h3>
  );

  return (
    <div
      data-product-caption=""
      // Stacked on a phone's two-up grid so the name gets the full width, and
      // again on the collection's four-up desktop grid (the default card, the
      // one given an href), where a name beside the price has only ~150px.
      className={cn(
        "flex flex-col gap-1.5 p-3 sm:flex-row sm:items-end sm:justify-between sm:gap-3 md:p-4",
        href && "lg:flex-col lg:items-stretch lg:justify-start lg:gap-1.5",
      )}
    >
      <div className="@container w-full min-w-0">
        <p className="chrome-label text-white/55">
          <span>{product.category}</span>
        </p>
        {href ? (
          <AppLink
            href={href}
            className="focus-visible:outline-ring block hover:text-white/80 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {name}
          </AppLink>
        ) : (
          name
        )}
      </div>
      <p className="font-plain shrink-0 text-[13px] tabular-nums">
        <span>{formatTaka(product.price)}</span>
      </p>
    </div>
  );
}
