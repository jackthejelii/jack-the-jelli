/**
 * Checkout reads the session and then the `user` collection for the stored
 * phone, so there is a real gap before CheckoutView renders. Mirrors its
 * display header, the 7/5 split, the member offer, the ruled numbered groups with their boxed
 * fields, and the summary panel.
 */
const SUMMARY_LINES = 3;

export default function CheckoutLoading() {
  return (
    <div
      className="mx-auto max-w-360 px-5 pt-32 pb-32 md:px-16 md:pt-40"
      aria-busy="true"
    >
      <div className="mb-12 md:mb-16">
        <div className="chrome-skeleton h-3 w-56" />
        <div className="chrome-skeleton mt-5 h-[clamp(2.6rem,7.5vw,6.8rem)] w-[min(34rem,80%)]" />
        <div className="chrome-skeleton mt-6 h-4 w-80 max-w-full" />
      </div>

      <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <div className="chrome-panel mb-12 p-5">
            <div className="chrome-skeleton h-5 w-48" />
            <div className="chrome-skeleton mt-3 h-4 w-full" />
            <div className="chrome-skeleton mt-4 h-12 w-full sm:w-56" />
          </div>
          {[5, 4].map((fields, group) => (
            <div key={group} className={group > 0 ? "mt-16" : ""}>
              <div className="chrome-rule">
                <div className="chrome-skeleton mt-1 h-3 w-28" />
                <div className="chrome-skeleton mt-3 h-9 w-64 max-w-full" />
              </div>
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
                {Array.from({ length: fields }).map((_, index) => (
                  // The last field spans both columns in the real form.
                  <div
                    key={index}
                    className={index === fields - 1 ? "sm:col-span-2" : ""}
                  >
                    <div className="chrome-skeleton h-3 w-24" />
                    <div className="border-border mt-3 h-12 w-full border" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5">
          <div className="chrome-panel p-5 md:p-7">
            <div className="chrome-skeleton h-3 w-24" />
            <div className="chrome-skeleton mt-3 h-9 w-56" />

            <div className="border-border mt-6 flex flex-col border-y">
              {Array.from({ length: SUMMARY_LINES }).map((_, index) => (
                <div
                  key={index}
                  className="border-border flex items-center gap-4 border-b py-4 last:border-b-0"
                >
                  <div className="chrome-skeleton h-16 w-14 shrink-0 rounded-[6px]" />
                  <div className="flex-1">
                    <div className="chrome-skeleton h-4 w-3/4" />
                    <div className="chrome-skeleton mt-2 h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>

            <div className="chrome-skeleton mt-6 h-3 w-28" />
            <div className="border-border mt-2 h-12 w-full border" />

            <div className="mt-6 flex flex-col gap-3">
              <div className="chrome-skeleton h-4 w-full" />
              <div className="chrome-skeleton h-4 w-2/3" />
            </div>
            <div className="chrome-skeleton mt-6 h-14 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
