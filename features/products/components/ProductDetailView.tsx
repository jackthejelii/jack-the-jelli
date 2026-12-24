"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import AppLink from "@/components/layout/AppLink";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStockStatus } from "@/features/products/lib/stock";
import { defaultVariant } from "@/features/products/lib/variants";
import PromisedDate from "@/features/checkout/components/PromisedDate";
import {
  canPreorder,
  PREORDER_DISCOUNT_PERCENT,
  preorderPrice,
} from "@/features/checkout/lib/preorder";
import AddToCartButton from "@/features/products/components/AddToCartButton";
import ColorSwatches from "@/features/products/components/ColorSwatches";
import MobileBuyBar from "@/features/products/components/MobileBuyBar";
import ProductGallery from "@/features/products/components/ProductGallery";
import ProductSpecList from "@/features/products/components/ProductSpecList";
import { formatPrice } from "@/features/products/lib/format";
import { productAlt } from "@/features/products/lib/product-text";
import { trackViewContent } from "@/features/tracking/lib/track";
import type {
  ProductDetail,
  ProductDetailVariant,
} from "@/features/products/lib/types";

function stockLabel(stock: number, lowStockThreshold: number) {
  switch (getStockStatus(stock, lowStockThreshold)) {
    case "out-of-stock":
      return "Sold out";
    case "low-stock":
      return `Only ${stock} remaining`;
    case "in-stock":
      return "In stock";
  }
}

/**
 * The entrance for the two columns.
 *
 * This used to be `<Reveal>`, which sets `opacity: 0` in CSS and waits for an
 * IntersectionObserver to clear it. That is right for content further down a
 * page and wrong here: these two columns *are* the first viewport, so the
 * photograph, name, price and buy button all rendered invisible until
 * hydration finished — and stayed invisible if it never did. `app/globals.css`
 * already states the rule ("nothing may be left permanently invisible when an
 * animation fails to run"); the observer was the thing breaking it.
 *
 * `animate-in` plays on mount from a filled `both` state and rests visible, so
 * the motion is unchanged to anyone watching and the content is present on the
 * first frame for anyone who is not — no JS, failed hydration, or a crawler.
 * Same pattern the related-products rail already uses.
 */
const COLUMN_ENTRANCE =
  "animate-in fade-in slide-in-from-bottom-4 fill-mode-both ease-editorial duration-(--motion-reveal)";

/**
 * A client component, unlike the rest of the detail route, because the selected
 * colourway is state that four separate things read: the gallery, the stock
 * line, the buy button and the reference number in the spec list. Holding it in
 * one place above all four is what makes a swatch click swap the whole page
 * with no navigation and no refetch — the payload for every colour is already
 * here.
 */
export default function ProductDetailView({
  product,
  lowStockThreshold,
  shippingCopy,
  preorderShippingCopy,
}: {
  product: ProductDetail;
  /**
   * "How low is low", read from the shop's settings on the server. A required
   * prop rather than a defaulted one so a future caller cannot silently fall
   * back to the shipped 5 after the owner has changed it.
   */
  lowStockThreshold: number;
  /** The delivery sentence for the spec list, built from live settings. */
  shippingCopy: string;
  /** The same sentence for a colour that is on pre-order. */
  preorderShippingCopy: string;
}) {
  // Opens on the first colourway with stock — see defaultVariant.
  const [selectedId, setSelectedId] = useState(
    () => defaultVariant(product.variants)?.id ?? "",
  );
  // One ViewContent per product page. Keyed on the product, not the swatch:
  // changing colour is not viewing another product. The ref absorbs
  // StrictMode's dev double-invoke.
  const viewTracked = useRef<string | null>(null);
  useEffect(() => {
    if (viewTracked.current === product.id) return;
    viewTracked.current = product.id;
    trackViewContent({
      id: product.id,
      name: product.name,
      price: product.price,
    });
  }, [product.id, product.name, product.price]);

  const selected =
    product.variants.find((colorway) => colorway.id === selectedId) ??
    product.variants[0];

  // Fall back through the colourway's gallery, then the placeholder the
  // collection grid already uses — the gallery expects a non-empty list.
  const images = selected?.images.length
    ? selected.images
    : [{ url: "/image-placeholder.jpg" }];

  const stockStatus = getStockStatus(selected?.stock ?? 0, lowStockThreshold);
  const soldOut = stockStatus === "out-of-stock";
  const preorder = !!selected && canPreorder(product, selected);

  // Caps the title so its longest word fits the column instead of splitting.
  // The title face runs about 1.06em per character at most.
  const longestWord = Math.max(
    ...product.name.split(/\s+/).map((word) => word.length),
    1,
  );
  const titleFit = `${(100 / (longestWord * 1.06)).toFixed(2)}cqw`;

  // The nearest colourway that can actually be bought, offered when the
  // selected one cannot. Sold out used to be the end of the page: a disabled
  // grey slab and nothing else, at the exact moment the shopper had already
  // decided they wanted the object. Naming a colour that is ready to ship
  // costs one line and keeps the demand the page has just created.
  const alternative: ProductDetailVariant | undefined = soldOut
    ? defaultVariant(product.variants.filter((colorway) => colorway.stock > 0))
    : undefined;

  return (
    // data-product-root: the boundary AddToCartButton searches for the image it
    // sends to the cart — features/cart/lib/fly-to-cart.ts.
    <div
      // pt-24 on mobile rather than pt-32: 32px of the old top padding bought
      // nothing on a phone and cost 32px of the only screen that decides
      // whether the shopper keeps scrolling. pb clears the fixed buy bar.
      className="px-4 pt-28 pb-40 md:px-6 md:pt-32 md:pb-32"
      data-product-root=""
    >
      <AppLink
        href="/collection"
        className="chrome-label ease-editorial mb-6 inline-flex w-fit items-center gap-1.5 border-b border-white/40 pb-1 text-white/70 transition-colors duration-(--motion-quick) hover:border-white hover:text-white"
      >
        <ArrowLeft className="size-3" aria-hidden="true" />
        The Collections
      </AppLink>

      {/* The two columns arrive one stagger step apart rather than together:
          the photograph is what the page is for, and the details answer it.
          The entrance class sits on each column's own element rather than in a
          wrapper, so the flex row and the sticky column keep the DOM they had
          when this was an observer-driven Reveal. */}
      <div className="flex flex-col gap-10 lg:flex-row lg:gap-14">
        <div className={cn(COLUMN_ENTRANCE, "w-full lg:w-3/5")}>
          {/* Keyed by colourway so switching colours mounts a fresh carousel.
              Without it embla keeps the old slide index, and picking a colour
              from the third photo of the last one opens on its third photo.
              The remount is also what the crossfade rides on: a fresh mount
              replays ProductGallery's own entrance, so a swatch click reads as
              one photograph dissolving into another instead of a hard cut. */}
          <ProductGallery
            key={selected?.id}
            images={images}
            alt={productAlt(product, selected?.color)}
          />
        </div>

        <div className="w-full lg:w-2/5">
          <div
            className={cn(COLUMN_ENTRANCE, "flex flex-col lg:sticky lg:top-32")}
            // One stagger step behind the photograph: the picture is what the
            // page is for, and the details answer it.
            style={{ animationDelay: "var(--motion-stagger)" }}
          >
            <p className="chrome-label text-white/55">{product.category}</p>
            <div className="@container mt-3">
              <h1
                className="chrome-display text-[length:min(clamp(2.8rem,5.6vw,5.75rem),var(--title-fit))] break-words"
                style={{ "--title-fit": titleFit } as CSSProperties}
              >
                {product.name}
              </h1>
            </div>
            <p className="font-plain mt-5 text-[22px] leading-none tabular-nums">
              {preorder ? (
                <>
                  {formatPrice(preorderPrice(product.price))}{" "}
                  <s className="ml-2 text-[16px] text-white/50">
                    <span className="sr-only">Usual price </span>
                    {formatPrice(product.price)}
                  </s>
                </>
              ) : (
                formatPrice(product.price)
              )}
            </p>

            {/* Must-read copy stays in Inter (font-plain), per the type split. */}
            {product.description && (
              <div className="border-border mt-8 flex flex-col gap-4 border-t pt-6">
                {product.description
                  .trim()
                  .split(/\r?\n\s*\r?\n/)
                  .map((paragraph, index) => (
                    <p
                      key={index}
                      className="font-plain text-[15px] leading-[1.65] whitespace-pre-line text-white/70"
                    >
                      {paragraph}
                    </p>
                  ))}
              </div>
            )}

            {/* Absent entirely for a one-colour piece, so nothing on the page
                implies a choice that isn't there. */}
            {product.variants.length > 1 && (
              <div className="chrome-rule mt-8">
                {/* Just "Colour" now. The selected name used to be appended
                    here after an em-dash, because it was the only place any
                    colour was named; every chip carries its own name below it
                    instead, which is where the eye already is when choosing. */}
                <p className="chrome-label text-white/55">Colour</p>
                <ColorSwatches
                  variants={product.variants}
                  selectedId={selected?.id ?? ""}
                  onSelect={setSelectedId}
                  preordersEnabled={product.preordersEnabled}
                  showNames
                  className="mt-4"
                />
              </div>
            )}

            {/* aria-live, because a swatch click rewrites this line, the
                gallery, and the button's meaning with no navigation — a
                screen reader otherwise gets silence and a changed page. */}
            <div className="mt-8 flex flex-col gap-4" aria-live="polite">
              <p
                className={cn(
                  "chrome-label flex items-center gap-2",
                  // Low stock earns the darker weight: scarcity is one of only
                  // two honest persuasion levers this brand has, and it used to
                  // render identically to "In stock" three shades down the
                  // page. getStockStatus has always returned three states; this
                  // is the first time the page shows three.
                  stockStatus === "low-stock"
                    ? "text-foreground"
                    : "text-white/60",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2",
                    soldOut
                      ? "bg-white/25"
                      : stockStatus === "low-stock"
                        ? "bg-(image:--chrome-irid)"
                        : "bg-foreground",
                  )}
                />
                {/* About the selected colour, not the piece: a sold-out black
                    says nothing about the tan sitting next to it. */}
                {preorder
                  ? "Out of stock, open for pre-order"
                  : stockLabel(selected?.stock ?? 0, lowStockThreshold)}
              </p>
              {preorder && (
                <p className="font-plain text-foreground text-[15px] leading-[1.6]">
                  {PREORDER_DISCOUNT_PERCENT}% off when you pre-order.{" "}
                  <PromisedDate />.
                </p>
              )}
              {selected && (
                <AddToCartButton
                  product={product}
                  colorway={{
                    id: selected.id,
                    color: selected.color,
                    hex: selected.hex,
                    stock: selected.stock,
                    thumbnail: selected.images[0]?.url,
                  }}
                  variant="detail"
                />
              )}

              {/* Only when there is somewhere to send them. A sold-out piece
                  with every colour gone gets the plain disabled button, because
                  offering a route that does not exist is worse than none. */}
              {alternative && (
                <button
                  type="button"
                  onClick={() => setSelectedId(alternative.id)}
                  className="font-plain text-foreground ease-editorial self-start text-left text-[15px] leading-[1.6] underline decoration-white/40 underline-offset-4 transition-colors duration-(--motion-quick) hover:decoration-white"
                >
                  The {alternative.color} is ready to ship.
                </button>
              )}
            </div>

            {/* Product-level, not colourway-level: material and dimensions are
                the same whichever colourway you pick, so this no longer changes
                under the swatch. */}
            <ProductSpecList
              material={product.material}
              dimensions={product.dimensions}
              shippingCopy={preorder ? preorderShippingCopy : shippingCopy}
            />
          </div>
        </div>
      </div>

      {selected && (
        <MobileBuyBar
          product={product}
          colorway={{
            id: selected.id,
            color: selected.color,
            hex: selected.hex,
            stock: selected.stock,
            thumbnail: selected.images[0]?.url,
          }}
          price={product.price}
        />
      )}
    </div>
  );
}
