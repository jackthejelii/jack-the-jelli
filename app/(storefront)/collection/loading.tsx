import ProductCardSkeleton from "@/features/products/components/ProductCardSkeleton";
import { PRODUCT_SKELETON_COUNT } from "@/features/products/lib/constants";

export default function CollectionLoading() {
  return (
    <>
      {/* Mirrors CollectionHero's band so there's no layout shift on swap-in */}
      <section className="px-2 pt-28 md:px-3">
        <div className="chrome-frame chrome-skeleton flex min-h-[230px] flex-col justify-end p-4 md:min-h-[300px] md:p-6">
          <div className="h-2.5 w-32 bg-white/10" />
          <div className="mt-4 h-14 w-3/4 max-w-xl bg-white/10 md:h-24" />
        </div>
      </section>

      <section className="px-2 pt-6 pb-28 md:px-3 md:pt-8 md:pb-36">
        {/* Filter row: search, category, sort — each under its rule. */}
        <div className="grid grid-cols-2 items-end gap-x-2 gap-y-5 px-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-3 md:px-3">
          {["w-full", "w-full sm:w-52", "w-full sm:w-52"].map((width, i) => (
            <div
              key={i}
              className={`chrome-rule ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`}
            >
              <div className="h-2.5 w-16 bg-white/10" />
              <div className={`chrome-skeleton mt-2 h-11 ${width}`} />
            </div>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-2 md:mt-10 md:gap-3 lg:grid-cols-4">
          {Array.from({ length: PRODUCT_SKELETON_COUNT }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </section>
    </>
  );
}
