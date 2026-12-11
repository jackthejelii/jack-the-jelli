import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

/**
 * Shown when the account has no orders attached to it yet.
 *
 * Hand-rolled rather than reusing <MessageScreen>, which renders an <h1> the
 * page has already spent.
 *
 * The /track link matters more than it looks: an order placed as a guest under
 * a different address is invisible here and will stay invisible, because
 * claimGuestOrders only matches the account's own verified email. Without this
 * link that customer has no route to their order at all.
 */
export default function OrderHistoryEmpty() {
  return (
    <div className="chrome-panel mt-4 flex flex-col items-start px-6 py-14 md:px-12 md:py-20">
      <p className="chrome-label text-white/55">No orders yet</p>

      <h2 className="chrome-display mt-4 max-w-2xl text-[clamp(2.2rem,6vw,4.5rem)]">
        Your history starts with{" "}
        <span className="chrome-irid-text">the first piece.</span>
      </h2>

      <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/65">
        Anything ordered as a guest appears here on its own, once you sign in
        with the same email address.
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5">
        <Link
          href="/collection"
          className="chrome-cta chrome-label focus-visible:outline-ring h-14 w-56 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Browse the collection
          <ArrowUpRight
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
            strokeWidth={2}
          />
        </Link>
        <Link
          href="/track"
          className="chrome-label focus-visible:outline-ring flex items-center gap-1 border-b border-white/60 pb-1 text-white/80 transition-colors duration-300 hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Track a guest order <ArrowUpRight className="h-3 w-3" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
