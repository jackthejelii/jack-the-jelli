/** Timeline steps and receipt lines drawn while the order loads. */
const TIMELINE_STEPS = 4;
const RECEIPT_LINES = 3;

/**
 * This route awaits the session and then the order itself, so it is two round
 * trips deep before anything paints. Mirrors the real page's back-link,
 * header, timeline panel and receipt panel at their actual sizes.
 */
export default function MyOrderDetailLoading() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-32 pb-32 md:px-10 md:pt-40">
      <div className="chrome-skeleton mb-10 h-[14px] w-24" />

      <div className="border-border flex flex-wrap items-end justify-between gap-x-8 gap-y-6 border-b pb-8">
        <div>
          <div className="chrome-skeleton h-[14px] w-28" />
          <div className="chrome-skeleton mt-3 h-[clamp(2.2rem,5.9vw,4.6rem)] w-[clamp(9rem,26vw,20rem)]" />
          <div className="chrome-skeleton mt-4 h-[24px] w-52" />
        </div>
        <div className="flex gap-8">
          <div className="chrome-skeleton h-12 w-32" />
          <div className="chrome-skeleton h-12 w-32" />
        </div>
      </div>

      <div className="mt-10 grid items-start gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div>
          <div className="chrome-skeleton mb-4 h-[24px] w-20" />
          <div className="chrome-panel flex flex-col gap-9 p-6 md:p-8">
            {Array.from({ length: TIMELINE_STEPS }).map((_, index) => (
              <div key={index} className="flex gap-5">
                <div className="chrome-skeleton mt-1 size-[11px] rounded-full" />
                <div className="flex-1">
                  <div className="chrome-skeleton h-[14px] w-32" />
                  <div className="chrome-skeleton mt-2 h-[18px] w-3/4" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 lg:mt-0">
          <div className="chrome-skeleton mb-4 h-[24px] w-20" />
          <div className="chrome-panel flex flex-col">
            {Array.from({ length: RECEIPT_LINES }).map((_, index) => (
              <div
                key={index}
                className="border-border flex items-center gap-4 border-b px-5 py-5 md:gap-5 md:px-6"
              >
                <div className="chrome-skeleton size-16 shrink-0 rounded-[6px]" />
                <div className="flex-1">
                  <div className="chrome-skeleton h-[14px] w-1/4" />
                  <div className="chrome-skeleton mt-2 h-5 w-2/3" />
                </div>
                <div className="chrome-skeleton h-5 w-20" />
              </div>
            ))}
            <div className="flex flex-col gap-3 px-5 py-5 md:px-6">
              <div className="chrome-skeleton h-5 w-full" />
              <div className="chrome-skeleton h-5 w-full" />
              <div className="chrome-skeleton mt-4 h-7 w-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
