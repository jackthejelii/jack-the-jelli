/** The three "what happens next" steps below the band. */
const NEXT_STEPS = 3;
const RECEIPT_LINES = 3;

/**
 * The confirmation screen reads the receipt cookie and the session before it
 * can prove the order belongs to whoever is asking, so there is a real wait
 * here — and it lands right after checkout, the least forgiving moment on the
 * site to show a blank page. Mirrors the band, the steps and the receipt.
 */
export default function CheckoutSuccessLoading() {
  return (
    <div className="pt-28 pb-32 md:pt-32" aria-busy="true">
      <div className="px-2 md:px-3">
        <div className="chrome-frame chrome-skeleton flex min-h-[64svh] flex-col items-center justify-center gap-6 px-4">
          <div className="h-3 w-56 bg-white/10" />
          <div className="h-[clamp(5.5rem,18vw,16rem)] w-[min(44rem,85%)] bg-white/10" />
          <div className="h-20 w-64 bg-white/10" />
        </div>
      </div>

      <div className="mx-auto mt-20 max-w-5xl px-5 md:mt-28 md:px-6">
        <div className="chrome-skeleton h-3 w-44" />
        <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-6">
          {Array.from({ length: NEXT_STEPS }).map((_, index) => (
            <div key={index} className="chrome-rule">
              <div className="chrome-skeleton mt-1 h-3 w-6" />
              <div className="chrome-skeleton mt-3 h-7 w-48" />
              <div className="chrome-skeleton mt-3 h-4 w-full" />
              <div className="chrome-skeleton mt-2 h-4 w-3/4" />
            </div>
          ))}
        </div>

        <div className="chrome-skeleton mt-20 h-3 w-32 md:mt-24" />
        <div className="chrome-skeleton mt-3 h-12 w-48" />
        <div className="border-border mt-8 flex flex-col border">
          {Array.from({ length: RECEIPT_LINES }).map((_, index) => (
            <div
              key={index}
              className="border-border flex items-center gap-4 border-b px-5 py-5 last:border-b-0"
            >
              <div className="chrome-skeleton size-16 shrink-0" />
              <div className="flex-1">
                <div className="chrome-skeleton h-5 w-2/3" />
                <div className="chrome-skeleton mt-2 h-4 w-1/4" />
              </div>
              <div className="chrome-skeleton h-5 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
