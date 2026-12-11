"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import ProductCard from "@/features/products/components/ProductCard";
import {
  CAROUSEL_ARROW_CLASS,
  CAROUSEL_ITEM_CLASS,
} from "@/features/products/lib/carousel";
import type { Product } from "@/features/products/lib/types";
import { cn } from "@/lib/utils";

/** The shared arrow class, re-pointed at the chrome hairline (its own
 *  border-secondary is near-invisible on black). */
const ARROW_OVERRIDES = "border-border hover:border-foreground";

export default function RelatedProducts({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <section
      aria-labelledby="related-products-heading"
      className="px-2 pt-8 pb-28 md:px-3 md:pt-16 md:pb-36"
    >
      {/* The Carousel wraps the header too, so the arrows can sit up there
          and still read the embla context. */}
      <Carousel
        opts={{ align: "start", slidesToScroll: "auto" }}
        aria-label="Similar products"
      >
        <div className="flex items-end justify-between gap-6 px-2 md:px-3">
          <div>
            <p className="chrome-label text-white/55">
              (02) — You may also like
            </p>
            <h2
              id="related-products-heading"
              className="chrome-display mt-2 text-[clamp(2.4rem,6.5vw,5.5rem)]"
            >
              Pieces at this level
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <CarouselPrevious
              variant="ghost"
              className={cn(CAROUSEL_ARROW_CLASS, ARROW_OVERRIDES)}
            />
            <CarouselNext
              variant="ghost"
              className={cn(CAROUSEL_ARROW_CLASS, ARROW_OVERRIDES)}
            />
          </div>
        </div>

        <CarouselContent className="mt-7 -ml-2 pt-1 md:mt-9 md:-ml-3">
          {products.map((product, i) => (
            <CarouselItem
              key={product.id}
              className={cn(CAROUSEL_ITEM_CLASS, "pl-2 md:pl-3")}
            >
              {/* Mount-triggered for the same reason as the collection
                    grid, and additionally because these sit in a carousel: a
                    scroll observer would leave the off-screen slides hidden
                    until they were scrolled into view. */}
              <div
                className="animate-in fade-in slide-in-from-bottom-4 fill-mode-both ease-editorial duration-(--motion-reveal)"
                style={{
                  animationDelay: `calc(${Math.min(i, 5)} * var(--motion-stagger))`,
                }}
              >
                <ProductCard product={product} variant="quiet" />
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  );
}
