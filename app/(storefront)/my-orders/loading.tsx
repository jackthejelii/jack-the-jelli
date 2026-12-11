/** Rows drawn while the order query runs. Four is the common case, not a limit. */
const PLACEHOLDER_ROWS = 4;

/**
 * The header copy is static, so it is rendered for real; only the count and
 * the rows — which wait on the order query — are stood in for, at the real
 * rows' sizes (number / date / chip + rail / total + arrow), so nothing shifts
 * when the orders land.
 */
export default function MyOrdersLoading() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-32 pb-32 md:px-10 md:pt-40">
      <div className="border-border flex flex-wrap items-end justify-between gap-6 border-b pb-10">
        <div>
          <p className="chrome-label text-white/55">(01) — Account</p>
          <h1 className="chrome-display mt-3 text-[clamp(3rem,9vw,7.5rem)]">
            My orders
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-white/65">
            Every order placed with this account, newest first.
          </p>
        </div>
        <div className="flex flex-col items-end">
          <div className="chrome-skeleton h-[clamp(2.5rem,6vw,4.6rem)] w-24" />
          <div className="chrome-skeleton mt-3 h-[14px] w-12" />
        </div>
      </div>

      <div className="divide-border border-border mt-6 divide-y border-b">
        {Array.from({ length: PLACEHOLDER_ROWS }).map((_, index) => (
          <div
            key={index}
            className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 py-7 md:py-8"
          >
            <div>
              <div className="chrome-skeleton h-[26px] w-44" />
              <div className="chrome-skeleton mt-1.5 h-[19px] w-52" />
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-5 md:justify-end md:gap-x-12">
              <div className="min-w-[9rem]">
                <div className="chrome-skeleton h-6 w-28" />
                <div className="chrome-skeleton mt-3 h-[2px] w-[9rem]" />
              </div>
              <div className="flex items-center gap-5">
                <div className="chrome-skeleton h-[18px] w-24" />
                <div className="chrome-skeleton size-9" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
