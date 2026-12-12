import ProductCardSkeleton from "@/features/products/components/ProductCardSkeleton";

/**
 * Mirrors RelatedProducts' shell. The track below reproduces embla's own
 * markup — the overflow-hidden viewport, the negative-margin flex row and the
 * per-breakpoint `basis` of each slide — so the placeholder cards sit at the
 * exact widths the real carousel will use and nothing shifts when the
 * suspended section resolves. A plain div stands in for the carousel itself:
 * the placeholder never scrolls, so embla would be dead weight.
 */
export default function RelatedProductsSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="px-2 pt-8 pb-28 md:px-3 md:pt-16 md:pb-36"
    >
      <div className="flex items-end justify-between gap-6 px-2 md:px-3">
        <div className="flex flex-col gap-3">
          <div className="h-2.5 w-36 bg-white/10" />
          <div className="chrome-skeleton h-10 w-64 md:h-16 md:w-96" />
        </div>
        <div className="flex items-center gap-2">
          <div className="chrome-skeleton size-11" />
          <div className="chrome-skeleton size-11" />
        </div>
      </div>

      <div className="overflow-hidden">
        <div className="mt-7 -ml-2 flex pt-1 md:mt-9 md:-ml-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="min-w-0 shrink-0 grow-0 basis-[70%] pl-2 sm:basis-1/2 md:pl-3 lg:basis-1/3 xl:basis-1/4"
            >
              <ProductCardSkeleton variant="quiet" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
