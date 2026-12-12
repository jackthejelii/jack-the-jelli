export default function ProductLoading() {
  return (
    <>
      {/* Mirrors ProductDetailView's split layout so there's no shift on swap-in */}
      <div className="px-4 pt-28 pb-32 md:px-6 md:pt-32">
        {/* Back link */}
        <div className="mb-6 h-4 w-32 bg-white/10" />

        <div className="flex flex-col gap-10 lg:flex-row lg:gap-14">
          <div className="w-full lg:w-3/5">
            <div className="chrome-skeleton aspect-square w-full rounded-[14px] lg:mx-auto lg:max-w-[calc(100svh-14rem)]" />
            {/* Mirrors ProductGallery's auto-fit strip, and two thumbs rather
                than four — most pieces have two photographs, so four
                placeholders promised a strip that then shrank on swap-in. */}
            <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(0,5rem))] justify-start gap-2 sm:grid-cols-[repeat(auto-fit,minmax(0,7.5rem))]">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="chrome-skeleton aspect-square" />
              ))}
            </div>
          </div>

          <div className="flex w-full flex-col lg:w-2/5">
            {/* Eyebrow, display name, price */}
            <div className="h-2.5 w-40 bg-white/10" />
            <div className="chrome-skeleton mt-3 h-12 w-4/5 md:h-20" />
            <div className="chrome-skeleton mt-5 h-6 w-32" />

            <div className="border-border mt-8 flex flex-col gap-2 border-t pt-6">
              <div className="chrome-skeleton h-4 w-full" />
              <div className="chrome-skeleton h-4 w-full" />
              <div className="chrome-skeleton h-4 w-2/3" />
            </div>

            {/* "Colour" under its rule, then the swatch row — chips carry
                their names underneath, so the row stands ~54px tall. */}
            <div className="chrome-rule mt-8">
              <div className="h-2.5 w-16 bg-white/10" />
              <div className="chrome-skeleton mt-4 h-14 w-full" />
            </div>

            {/* Stock line, then the full-width CTA. */}
            <div className="mt-8 h-2.5 w-28 bg-white/10" />
            <div className="chrome-skeleton mt-4 h-14 w-full" />

            {/* The spec list: five hairline-ruled rows at py-5. Matching the
                real height is the point — a short placeholder lets everything
                below the fold jump on swap-in. */}
            <div className="border-border mt-10 border-b">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="border-border flex justify-between gap-8 border-t py-5"
                >
                  <div className="h-2.5 w-20 shrink-0 bg-white/10" />
                  <div className="chrome-skeleton h-4 w-2/5" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
