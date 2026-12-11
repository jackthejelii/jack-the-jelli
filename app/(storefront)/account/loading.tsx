/**
 * Shown while requireAuth() resolves the session. The heading block is static
 * copy, so it is rendered for real; the fields panel mirrors AccountForm's
 * sizes so the real form lands in the same place.
 */
const FIELDS = 3;

export default function AccountLoading() {
  return (
    <div className="mx-auto w-full max-w-360 px-5 py-16 pt-32 md:px-16 md:pt-40">
      <div className="mx-auto grid w-full max-w-5xl gap-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-16">
        <div>
          <p className="chrome-label text-white/55">(01) — Your details</p>
          <p
            aria-hidden="true"
            className="chrome-display mt-3 text-[clamp(3rem,9vw,7rem)]"
          >
            Account
          </p>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-white/65">
            The name, email and phone number on file with us.
          </p>
        </div>

        <div className="chrome-panel flex flex-col gap-7 p-6 md:p-8">
          {Array.from({ length: FIELDS }).map((_, index) => (
            <div key={index}>
              <div className="chrome-skeleton h-4 w-24" />
              <div className="chrome-skeleton mt-3 h-12 w-full" />
            </div>
          ))}
          <div className="chrome-skeleton mt-1 h-14 w-full" />
        </div>
      </div>
    </div>
  );
}
